(() => {
  "use strict";

  if (window.__RDPS_KAAD_BOOTED__) {
    return;
  }
  window.__RDPS_KAAD_BOOTED__ = true;

  const THREE = window.THREE;
  if (!THREE) {
    console.error("[RDPS_KAAD] Three.js not found. Load vendor/three.min.js before content_script.js.");
    return;
  }

  const CONFIG = {
    fastApiBase: "http://127.0.0.1:8000",
    backendTimeoutMs: 2200,
    minThreatToDispatch: 8
  };

  const EMOTION_MATRIX = {
    schema_version: "1.0.0",
    states: [
      {
        state: "Guardian",
        score_range: [0, 34],
        animation: "idle_guard",
        expression: "calm",
        move_speed_px: 260,
        physical_block: false
      },
      {
        state: "Analysis",
        score_range: [35, 69],
        animation: "scan_spin",
        expression: "focused",
        move_speed_px: 360,
        physical_block: false
      },
      {
        state: "Crisis",
        score_range: [70, 100],
        animation: "red_alert_block",
        expression: "alarm",
        move_speed_px: 520,
        physical_block: true
      }
    ]
  };

  const MICRO_CHECK_SEQUENCE = [
    "capture_dom_event_context",
    "url_at_symbol_detection",
    "typosquatting_entropy_and_brand_distance",
    "wallet_approval_signature_detection",
    "send_micro_details_to_backend",
    "map_score_to_emotion_and_react"
  ];

  const KNOWN_WEB3_BRANDS = [
    "metamask",
    "walletconnect",
    "coinbase",
    "uniswap",
    "opensea",
    "aave",
    "phantom",
    "arbitrum",
    "polygon",
    "binance"
  ];

  const APPROVAL_SIGNATURES = {
    "0x095ea7b3": "approve(address,uint256)",
    "0xa22cb465": "setApprovalForAll(address,bool)",
    "0x39509351": "increaseAllowance(address,uint256)",
    "0xd505accf": "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)"
  };

  const STATE = {
    emotion: "Guardian",
    riskScore: 0,
    target: {
      x: window.innerWidth * 0.85,
      y: window.innerHeight * 0.82
    },
    position: {
      x: window.innerWidth * 0.85,
      y: window.innerHeight * 0.82
    },
    speedPxPerSec: 260,
    blockerTimer: null,
    pendingTimer: null
  };

  let overlayRoot = null;
  let blocker = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let robot = null;
  let animationFrameHandle = null;
  let lastFrameTs = 0;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function toWorld(screenX, screenY) {
    return {
      x: screenX - window.innerWidth / 2,
      y: window.innerHeight / 2 - screenY
    };
  }

  function createOverlayRoot() {
    overlayRoot = document.createElement("div");
    overlayRoot.id = "rdps-kaad-overlay";
    overlayRoot.style.position = "fixed";
    overlayRoot.style.inset = "0";
    overlayRoot.style.zIndex = "2147483646";
    overlayRoot.style.pointerEvents = "none";
    overlayRoot.style.background = "transparent";
    overlayRoot.style.overflow = "hidden";
    document.documentElement.appendChild(overlayRoot);
  }

  function createBlocker() {
    blocker = document.createElement("div");
    blocker.id = "rdps-kaad-blocker";
    blocker.style.position = "fixed";
    blocker.style.display = "none";
    blocker.style.zIndex = "2147483647";
    blocker.style.border = "3px solid #ff3b3b";
    blocker.style.background = "rgba(255, 25, 25, 0.22)";
    blocker.style.backdropFilter = "blur(2px)";
    blocker.style.pointerEvents = "auto";
    blocker.style.color = "#ffffff";
    blocker.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    blocker.style.fontSize = "12px";
    blocker.style.padding = "8px";
    blocker.style.boxSizing = "border-box";
    blocker.textContent = "RDPS_KAAD: Suspicious action blocked";
    document.documentElement.appendChild(blocker);
  }

  function buildRobot() {
    const root = new THREE.Group();
    const rig = new THREE.Group();
    root.add(rig);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x39d2ff, flatShading: true });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x9ef9ff, flatShading: true });
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x1c6a94, flatShading: true });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });

    const body = new THREE.Mesh(new THREE.BoxGeometry(56, 66, 38), bodyMat);
    body.position.set(0, 0, 0);
    rig.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(50, 38, 34), headMat);
    head.position.set(0, 52, 2);
    rig.add(head);

    const eyeLeft = new THREE.Mesh(new THREE.BoxGeometry(7, 7, 2), eyeMat);
    const eyeRight = new THREE.Mesh(new THREE.BoxGeometry(7, 7, 2), eyeMat);
    eyeLeft.position.set(-11, 55, 20);
    eyeRight.position.set(11, 55, 20);
    rig.add(eyeLeft);
    rig.add(eyeRight);

    const armLeft = new THREE.Mesh(new THREE.BoxGeometry(14, 45, 14), limbMat);
    const armRight = armLeft.clone();
    armLeft.position.set(-39, 4, 0);
    armRight.position.set(39, 4, 0);
    rig.add(armLeft);
    rig.add(armRight);

    const legLeft = new THREE.Mesh(new THREE.BoxGeometry(16, 34, 16), limbMat);
    const legRight = legLeft.clone();
    legLeft.position.set(-13, -50, 0);
    legRight.position.set(13, -50, 0);
    rig.add(legLeft);
    rig.add(legRight);

    const antennaStem = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 16, 6), limbMat);
    antennaStem.position.set(0, 80, 0);
    rig.add(antennaStem);

    const antennaTip = new THREE.Mesh(
      new THREE.OctahedronGeometry(5, 0),
      new THREE.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x003d4a, flatShading: true })
    );
    antennaTip.position.set(0, 90, 0);
    rig.add(antennaTip);

    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(48, 2.8, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x00fff0, transparent: true, opacity: 0.85 })
    );
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.set(0, 12, 0);
    scanRing.visible = false;
    rig.add(scanRing);

    const crisisShield = new THREE.Mesh(
      new THREE.CircleGeometry(66, 6),
      new THREE.MeshBasicMaterial({
        color: 0xff2d2d,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide
      })
    );
    crisisShield.position.set(0, 0, -18);
    crisisShield.visible = false;
    rig.add(crisisShield);

    return {
      root,
      rig,
      scanRing,
      crisisShield,
      eyeMat,
      bodyMat,
      headMat,
      limbMat,
      antennaTip
    };
  }

  function initThreeScene() {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.pointerEvents = "none";
    overlayRoot.appendChild(renderer.domElement);

    scene = new THREE.Scene();

    camera = new THREE.OrthographicCamera(
      -window.innerWidth / 2,
      window.innerWidth / 2,
      window.innerHeight / 2,
      -window.innerHeight / 2,
      0.1,
      2000
    );
    camera.position.set(0, 0, 800);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(180, 220, 200);
    const rim = new THREE.DirectionalLight(0x00f5ff, 0.35);
    rim.position.set(-220, 80, 140);
    scene.add(ambient, key, rim);

    robot = buildRobot();
    scene.add(robot.root);
    setRobotPosition(STATE.position.x, STATE.position.y);
  }

  function setRobotPosition(screenX, screenY) {
    const world = toWorld(screenX, screenY);
    robot.root.position.set(world.x, world.y, 0);
  }

  function getEmotionByScore(score) {
    return EMOTION_MATRIX.states.find((entry) => score >= entry.score_range[0] && score <= entry.score_range[1]) || EMOTION_MATRIX.states[0];
  }

  function applyEmotionPalette(name) {
    if (name === "Guardian") {
      robot.bodyMat.color.setHex(0x39d2ff);
      robot.headMat.color.setHex(0x9ef9ff);
      robot.limbMat.color.setHex(0x1c6a94);
      robot.eyeMat.color.setHex(0x00f5ff);
      robot.antennaTip.material.color.setHex(0x00f5ff);
      robot.antennaTip.material.emissive.setHex(0x003d4a);
    } else if (name === "Analysis") {
      robot.bodyMat.color.setHex(0x74d85d);
      robot.headMat.color.setHex(0xbff79f);
      robot.limbMat.color.setHex(0x2e7a26);
      robot.eyeMat.color.setHex(0xf5ff64);
      robot.antennaTip.material.color.setHex(0xffff7a);
      robot.antennaTip.material.emissive.setHex(0x5a5a00);
    } else {
      robot.bodyMat.color.setHex(0xff4c4c);
      robot.headMat.color.setHex(0xff8b8b);
      robot.limbMat.color.setHex(0x7d1f1f);
      robot.eyeMat.color.setHex(0xfff2a8);
      robot.antennaTip.material.color.setHex(0xffd7d7);
      robot.antennaTip.material.emissive.setHex(0x660000);
    }
  }

  function clearBlocker() {
    if (!blocker) {
      return;
    }
    blocker.style.display = "none";
    if (STATE.blockerTimer) {
      clearTimeout(STATE.blockerTimer);
      STATE.blockerTimer = null;
    }
  }

  function activateBlocker(targetEl) {
    if (!blocker) {
      return;
    }

    const fallbackX = window.innerWidth * 0.5 - 130;
    const fallbackY = window.innerHeight * 0.5 - 70;
    let left = fallbackX;
    let top = fallbackY;
    let width = 260;
    let height = 140;

    if (targetEl && targetEl instanceof Element) {
      const rect = targetEl.getBoundingClientRect();
      left = clamp(rect.left - 8, 0, window.innerWidth - 10);
      top = clamp(rect.top - 8, 0, window.innerHeight - 10);
      width = clamp(rect.width + 16, 120, window.innerWidth - left);
      height = clamp(rect.height + 16, 70, window.innerHeight - top);
    }

    blocker.style.left = `${left}px`;
    blocker.style.top = `${top}px`;
    blocker.style.width = `${width}px`;
    blocker.style.height = `${height}px`;
    blocker.style.display = "block";

    if (STATE.blockerTimer) {
      clearTimeout(STATE.blockerTimer);
    }
    STATE.blockerTimer = setTimeout(clearBlocker, 3200);
  }

  function setEmotionFromRisk(riskScore, targetEl) {
    STATE.riskScore = clamp(Math.round(riskScore), 0, 100);
    const next = getEmotionByScore(STATE.riskScore);

    if (STATE.emotion !== next.state) {
      STATE.emotion = next.state;
      applyEmotionPalette(STATE.emotion);
    }

    STATE.speedPxPerSec = next.move_speed_px;
    if (next.physical_block) {
      activateBlocker(targetEl);
    } else {
      clearBlocker();
    }
  }

  function detectAtSymbol(url) {
    return /@|%40/i.test(url);
  }

  function shannonEntropy(input) {
    if (!input) {
      return 0;
    }

    const text = String(input).toLowerCase();
    const map = new Map();
    for (const char of text) {
      map.set(char, (map.get(char) || 0) + 1);
    }

    let entropy = 0;
    for (const count of map.values()) {
      const p = count / text.length;
      entropy -= p * Math.log2(p);
    }
    return Number(entropy.toFixed(4));
  }

  function levenshteinDistance(a, b) {
    const left = String(a || "").toLowerCase();
    const right = String(b || "").toLowerCase();
    const rows = left.length + 1;
    const cols = right.length + 1;

    const dp = Array.from({ length: rows }, () => Array(cols).fill(0));
    for (let i = 0; i < rows; i += 1) dp[i][0] = i;
    for (let j = 0; j < cols; j += 1) dp[0][j] = j;

    for (let i = 1; i < rows; i += 1) {
      for (let j = 1; j < cols; j += 1) {
        const cost = left[i - 1] === right[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }

    return dp[rows - 1][cols - 1];
  }

  function getHostnameLabel(hostname) {
    if (!hostname) {
      return "";
    }
    const chunks = hostname.toLowerCase().split(".");
    if (chunks.length <= 2) {
      return chunks[0] || "";
    }
    return chunks[chunks.length - 2] || "";
  }

  function typosquatSignal(hostname) {
    const label = getHostnameLabel(hostname);
    if (!label) {
      return { score: 0, closest_brand: null, distance: null };
    }

    let closestBrand = null;
    let closestDistance = Number.POSITIVE_INFINITY;

    for (const brand of KNOWN_WEB3_BRANDS) {
      const distance = levenshteinDistance(label, brand);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestBrand = brand;
      }
    }

    let score = 0;
    if (closestDistance === 1) score = 32;
    else if (closestDistance === 2) score = 18;

    if (/[01345@$]/.test(label) && closestDistance <= 2) {
      score += 8;
    }

    return {
      score: clamp(score, 0, 45),
      closest_brand: closestBrand,
      distance: Number.isFinite(closestDistance) ? closestDistance : null
    };
  }

  function parseWalletTransaction(method, params) {
    let txCandidate = null;
    if (Array.isArray(params) && params.length > 0) {
      const firstParam = params[0];
      if (Array.isArray(firstParam) && firstParam.length > 0) {
        txCandidate = firstParam[0];
      } else {
        txCandidate = firstParam;
      }
    }

    const data = txCandidate && typeof txCandidate.data === "string" ? txCandidate.data.toLowerCase() : "";
    const selector = data.slice(0, 10);
    const signatureName = APPROVAL_SIGNATURES[selector] || null;

    return {
      method: method || "",
      selector,
      signature_name: signatureName,
      is_approval_signature: Boolean(signatureName),
      is_unlimited_approval: /f{64}$/i.test(data),
      transaction_to: txCandidate && txCandidate.to ? txCandidate.to : null,
      transaction_data: data
    };
  }

  function computeHeuristicRisk(input) {
    let score = 0;

    if (input.url_has_at_symbol) {
      score += 28;
    }

    if (input.hostname_entropy >= 4.1) {
      score += 24;
    } else if (input.hostname_entropy >= 3.6) {
      score += 14;
    }

    score += input.typosquat.score;

    if (input.wallet.is_approval_signature) {
      score += 24;
    }

    if (input.wallet.is_unlimited_approval) {
      score += 24;
    }

    if (input.trigger === "form_submit" && input.dom.has_password_field) {
      score += 10;
    }

    if (input.page_url.startsWith("http://")) {
      score += 8;
    }

    return clamp(score, 0, 100);
  }

  function extractModelRiskScore(responseBody, fallbackScore) {
    if (responseBody && typeof responseBody.risk_score === "number") {
      return clamp(responseBody.risk_score, 0, 100);
    }

    const firstResult = Array.isArray(responseBody && responseBody.results) ? responseBody.results[0] : null;
    if (firstResult && typeof firstResult.final_score === "number") {
      const modelScore = firstResult.final_score <= 1 ? firstResult.final_score * 100 : firstResult.final_score;
      const verdict = String(firstResult.final_verdict || "").toUpperCase();
      const verdictBias = verdict.includes("PHISH") || verdict.includes("MAL") ? 20 : 0;
      return clamp(Math.max(modelScore + verdictBias, fallbackScore), 0, 100);
    }

    return clamp(fallbackScore, 0, 100);
  }

  async function sendMicroDetailsForScoring(microDetails) {
    const payload = {
      urls: [microDetails.page_url],
      micro_details: microDetails,
      check_sequence: MICRO_CHECK_SEQUENCE,
      source: "rdps_kaad_extension"
    };

    const endpoints = [
      `${CONFIG.fastApiBase}/api/v1/analyze-extension`,
      `${CONFIG.fastApiBase}/api/v1/analyze`
    ];

    for (const endpoint of endpoints) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), CONFIG.backendTimeoutMs);

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        clearTimeout(timeout);
        if (!response.ok) {
          continue;
        }

        const responseBody = await response.json();
        return {
          source: endpoint,
          risk_score: extractModelRiskScore(responseBody, microDetails.heuristic_risk),
          response: responseBody
        };
      } catch (error) {
        // Continue to fallback endpoint or local heuristic score.
      }
    }

    return {
      source: "local_heuristic_fallback",
      risk_score: microDetails.heuristic_risk,
      response: null
    };
  }

  function findLikelySensitiveElement(seedEl) {
    if (seedEl && seedEl instanceof Element) {
      const scoped = seedEl.closest("form, button, a, input, textarea, [role='button']");
      if (scoped) {
        return scoped;
      }
    }

    const fallbackSelectors = [
      "form:has(input[type='password'])",
      "input[type='password']",
      "button[type='submit']",
      "button",
      "a"
    ];

    for (const selector of fallbackSelectors) {
      try {
        const found = document.querySelector(selector);
        if (found) {
          return found;
        }
      } catch (error) {
        // Ignore invalid selector support across pages.
      }
    }

    return null;
  }

  function elementCenter(targetEl) {
    if (!targetEl || !(targetEl instanceof Element)) {
      return {
        x: window.innerWidth * 0.82,
        y: window.innerHeight * 0.22
      };
    }

    const rect = targetEl.getBoundingClientRect();
    return {
      x: clamp(rect.left + rect.width / 2, 40, window.innerWidth - 40),
      y: clamp(rect.top + rect.height / 2, 40, window.innerHeight - 40)
    };
  }

  function commandRobotTo(screenX, screenY, riskScore) {
    const boundedX = clamp(screenX, 26, window.innerWidth - 26);
    const boundedY = clamp(screenY, 26, window.innerHeight - 26);
    STATE.target = { x: boundedX, y: boundedY };

    const urgencyBoost = riskScore >= 70 ? 120 : riskScore >= 35 ? 60 : 0;
    STATE.speedPxPerSec = getEmotionByScore(riskScore).move_speed_px + urgencyBoost;
  }

  async function runMicroDetailChecks(trigger, seedElement, walletContext) {
    const pageUrl = window.location.href;
    const safeUrl = (() => {
      try {
        return new URL(pageUrl);
      } catch (error) {
        return null;
      }
    })();

    const hostname = safeUrl ? safeUrl.hostname : "";
    const urlHasAtSymbol = detectAtSymbol(pageUrl);
    const hostnameEntropy = shannonEntropy(hostname.replace(/\./g, ""));
    const typoSignal = typosquatSignal(hostname);

    const targetEl = findLikelySensitiveElement(seedElement);
    const wallet = walletContext || {
      method: null,
      selector: null,
      signature_name: null,
      is_approval_signature: false,
      is_unlimited_approval: false,
      transaction_to: null,
      transaction_data: null
    };

    const domSignals = {
      has_password_field: Boolean(document.querySelector("input[type='password']")),
      is_https: pageUrl.startsWith("https://"),
      focused_tag: document.activeElement ? document.activeElement.tagName.toLowerCase() : null
    };

    const heuristicRisk = computeHeuristicRisk({
      trigger,
      page_url: pageUrl,
      url_has_at_symbol: urlHasAtSymbol,
      hostname_entropy: hostnameEntropy,
      typosquat: typoSignal,
      wallet,
      dom: domSignals
    });

    const microDetails = {
      trigger,
      event_timestamp: new Date().toISOString(),
      page_title: document.title,
      page_url: pageUrl,
      hostname,
      url_has_at_symbol: urlHasAtSymbol,
      hostname_entropy: hostnameEntropy,
      typosquat: typoSignal,
      wallet,
      dom: domSignals,
      heuristic_risk: heuristicRisk
    };

    const scored = heuristicRisk >= CONFIG.minThreatToDispatch
      ? await sendMicroDetailsForScoring(microDetails)
      : { source: "low_signal_skip_backend", risk_score: heuristicRisk, response: null };

    const finalRisk = clamp(Math.max(scored.risk_score, heuristicRisk), 0, 100);
    const coordinate = elementCenter(targetEl);
    commandRobotTo(coordinate.x, coordinate.y, finalRisk);
    setEmotionFromRisk(finalRisk, targetEl);
  }

  function queueMicroChecks(trigger, seedElement, walletContext, delayMs = 120) {
    if (STATE.pendingTimer) {
      clearTimeout(STATE.pendingTimer);
      STATE.pendingTimer = null;
    }

    STATE.pendingTimer = setTimeout(() => {
      STATE.pendingTimer = null;
      runMicroDetailChecks(trigger, seedElement, walletContext).catch((error) => {
        console.warn("[RDPS_KAAD] Micro-check failed", error);
      });
    }, delayMs);
  }

  function handleClick(event) {
    const target = event.target instanceof Element ? event.target.closest("button, a, input[type='submit'], [role='button']") : null;
    if (!target) {
      return;
    }

    const label = (
      target.innerText ||
      target.getAttribute("aria-label") ||
      (target.value || "")
    ).toLowerCase();

    if (/(login|sign in|connect|wallet|approve|confirm|unlock|submit|swap|permit)/.test(label)) {
      queueMicroChecks("action_click", target, null, 30);
    }
  }

  function handleSubmit(event) {
    const form = event.target instanceof Element ? event.target : null;
    queueMicroChecks("form_submit", form, null, 0);
  }

  function handlePasswordFocus(event) {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === "password") {
      queueMicroChecks("password_focus", target.form || target, null, 40);
    }
  }

  function injectWalletInterceptor() {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.textContent = `
      (() => {
        if (window.__RDPS_KAAD_WALLET_HOOK__) return;
        window.__RDPS_KAAD_WALLET_HOOK__ = true;

        const eth = window.ethereum;
        if (!eth || typeof eth.request !== "function") return;

        const originalRequest = eth.request.bind(eth);
        eth.request = async (args) => {
          try {
            const method = args && args.method ? args.method : "";
            const params = Array.isArray(args && args.params) ? args.params : [];
            window.postMessage({
              source: "RDPS_KAAD_WALLET_HOOK",
              method,
              params,
              pageUrl: location.href,
              ts: Date.now()
            }, "*");
          } catch (_) {}
          return originalRequest(args);
        };
      })();
    `;

    (document.documentElement || document.head).appendChild(script);
    script.remove();
  }

  function handleWalletMessage(event) {
    if (event.source !== window || !event.data || event.data.source !== "RDPS_KAAD_WALLET_HOOK") {
      return;
    }

    const method = event.data.method || "";
    const params = event.data.params || [];

    const walletTx = parseWalletTransaction(method, params);
    if (walletTx.is_approval_signature || method.includes("sign") || method.includes("sendTransaction")) {
      queueMicroChecks("wallet_request", document.activeElement, walletTx, 0);
    }
  }

  function updateMotion(deltaSeconds) {
    const dx = STATE.target.x - STATE.position.x;
    const dy = STATE.target.y - STATE.position.y;
    const distance = Math.hypot(dx, dy);

    if (distance > 0.35) {
      const step = Math.min(distance, STATE.speedPxPerSec * deltaSeconds);
      STATE.position.x += (dx / distance) * step;
      STATE.position.y += (dy / distance) * step;
    }

    setRobotPosition(STATE.position.x, STATE.position.y);
  }

  function updateEmotionAnimation(elapsedSeconds) {
    const t = elapsedSeconds;

    if (STATE.emotion === "Guardian") {
      robot.scanRing.visible = false;
      robot.crisisShield.visible = false;
      robot.rig.rotation.y = Math.sin(t * 1.8) * 0.06;
      robot.rig.position.y = Math.sin(t * 2.6) * 3;
      robot.rig.scale.setScalar(1 + Math.sin(t * 2.2) * 0.015);
    } else if (STATE.emotion === "Analysis") {
      robot.scanRing.visible = true;
      robot.crisisShield.visible = false;
      robot.scanRing.rotation.z += 0.085;
      robot.rig.rotation.y = Math.sin(t * 4.0) * 0.14;
      robot.rig.position.y = Math.sin(t * 5.2) * 2.2;
      robot.rig.scale.setScalar(1.02);
    } else {
      robot.scanRing.visible = true;
      robot.crisisShield.visible = true;
      robot.scanRing.rotation.z += 0.16;
      const pulse = 1 + Math.abs(Math.sin(t * 8.5)) * 0.12;
      robot.rig.scale.set(pulse, pulse, pulse);
      robot.rig.position.y = Math.sin(t * 12.0) * 3.5;
      robot.crisisShield.material.opacity = 0.16 + Math.abs(Math.sin(t * 9.5)) * 0.25;
    }
  }

  function renderFrame(nowMs) {
    if (!lastFrameTs) {
      lastFrameTs = nowMs;
    }
    const delta = clamp((nowMs - lastFrameTs) / 1000, 0.001, 0.1);
    lastFrameTs = nowMs;

    updateMotion(delta);
    updateEmotionAnimation(nowMs / 1000);
    renderer.render(scene, camera);

    animationFrameHandle = requestAnimationFrame(renderFrame);
  }

  function handleResize() {
    if (!renderer || !camera) {
      return;
    }

    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.left = -window.innerWidth / 2;
    camera.right = window.innerWidth / 2;
    camera.top = window.innerHeight / 2;
    camera.bottom = -window.innerHeight / 2;
    camera.updateProjectionMatrix();

    STATE.target.x = clamp(STATE.target.x, 20, window.innerWidth - 20);
    STATE.target.y = clamp(STATE.target.y, 20, window.innerHeight - 20);
    STATE.position.x = clamp(STATE.position.x, 20, window.innerWidth - 20);
    STATE.position.y = clamp(STATE.position.y, 20, window.innerHeight - 20);
  }

  function bootstrap() {
    createOverlayRoot();
    createBlocker();
    initThreeScene();

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSubmit, true);
    document.addEventListener("focusin", handlePasswordFocus, true);
    window.addEventListener("message", handleWalletMessage, false);
    window.addEventListener("resize", handleResize, { passive: true });

    injectWalletInterceptor();

    queueMicroChecks("page_boot", null, null, 200);
    animationFrameHandle = requestAnimationFrame(renderFrame);

    console.info("[RDPS_KAAD] Booted", {
      emotion_matrix: EMOTION_MATRIX,
      micro_check_sequence: MICRO_CHECK_SEQUENCE
    });
  }

  bootstrap();
})();
