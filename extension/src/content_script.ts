/**
 * RDPS_KAAD — Content Script (TypeScript)
 * 3D Robot Guardian with emotion-driven animations, Web3 interception,
 * HUD status bar, and crisis-mode blocker overlay.
 *
 * Requires Three.js loaded via manifest content_scripts vendor entry.
 */

import { getEmotionByScore } from "./emotion_matrix";
import { injectWeb3Sniffer, parseWalletMessage } from "./web3_sniffer";
import type { RobotState, WalletContext, MicroDetails, BgMessageType, BgResponse, ExtensionApiResponse } from "./types";

declare const THREE: typeof import("three");

// ─── Guard: single boot ──────────────────────────────────────────────────────
if ((window as unknown as Record<string, boolean>).__RDPS_KAAD_BOOTED__) {
    throw new Error("already booted");
}
(window as unknown as Record<string, boolean>).__RDPS_KAAD_BOOTED__ = true;

if (!(window as unknown as Record<string, unknown>).THREE) {
    console.error("[RDPS_KAAD] Three.js not loaded. Aborting content script.");
    throw new Error("Three.js missing");
}

// ─── Constants ───────────────────────────────────────────────────────────────
const MIN_HEURISTIC_TO_DISPATCH = 8;
const MIN_SCAN_INTERVAL_MS = 1500;

const KNOWN_WEB3_BRANDS = [
    "metamask", "walletconnect", "coinbase", "uniswap", "opensea",
    "aave", "phantom", "arbitrum", "polygon", "binance",
];

// ─── State ───────────────────────────────────────────────────────────────────
const STATE: {
    emotion: RobotState;
    riskScore: number;
    target: { x: number; y: number };
    position: { x: number; y: number };
    speedPxPerSec: number;
    blockerTimer: ReturnType<typeof setTimeout> | null;
    pendingTimer: ReturnType<typeof setTimeout> | null;
    lastScanTs: number;
    animTime: number;
} = {
    emotion: "IDLE",
    riskScore: 0,
    target: { x: window.innerWidth * 0.85, y: window.innerHeight * 0.82 },
    position: { x: window.innerWidth * 0.85, y: window.innerHeight * 0.82 },
    speedPxPerSec: 260,
    blockerTimer: null,
    pendingTimer: null,
    lastScanTs: 0,
    animTime: 0,
};

// ─── DOM Elements ─────────────────────────────────────────────────────────────
let overlayRoot: HTMLDivElement;
let blocker: HTMLDivElement;
let hud: HTMLDivElement;
let renderer: THREE.WebGLRenderer;
let scene: THREE.Scene;
let camera: THREE.OrthographicCamera;
let animFrameHandle: number;

interface RobotParts {
    root: THREE.Group;
    rig: THREE.Group;
    armLeft: THREE.Mesh;
    armRight: THREE.Mesh;
    legLeft: THREE.Mesh;
    legRight: THREE.Mesh;
    antennaTip: THREE.Mesh;
    scanRing: THREE.Mesh;
    crisisShield: THREE.Mesh;
    eyeMat: THREE.MeshBasicMaterial;
    bodyMat: THREE.MeshStandardMaterial;
    headMat: THREE.MeshStandardMaterial;
    limbMat: THREE.MeshStandardMaterial;
}

let robot: RobotParts;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function clamp(v: number, lo: number, hi: number): number {
    return Math.min(hi, Math.max(lo, v));
}

function toWorld(screenX: number, screenY: number): { x: number; y: number } {
    return {
        x: screenX - window.innerWidth / 2,
        y: window.innerHeight / 2 - screenY,
    };
}

function shannonEntropy(s: string): number {
    if (!s) return 0;
    const map = new Map<string, number>();
    for (const c of s.toLowerCase()) map.set(c, (map.get(c) ?? 0) + 1);
    let e = 0;
    for (const n of map.values()) { const p = n / s.length; e -= p * Math.log2(p); }
    return +e.toFixed(4);
}

function levenshtein(a: string, b: string): number {
    const r = a.length + 1, c = b.length + 1;
    const dp = Array.from({ length: r }, () => Array<number>(c).fill(0));
    for (let i = 0; i < r; i++) dp[i][0] = i;
    for (let j = 0; j < c; j++) dp[0][j] = j;
    for (let i = 1; i < r; i++)
        for (let j = 1; j < c; j++)
            dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[r - 1][c - 1];
}

function typosquatScore(hostname: string): number {
    const parts = hostname.toLowerCase().split(".");
    const label = parts.length <= 2 ? parts[0] : parts[parts.length - 2];
    let best = Infinity;
    for (const brand of KNOWN_WEB3_BRANDS) best = Math.min(best, levenshtein(label, brand));
    if (best === 1) return 32;
    if (best === 2) return 18;
    return 0;
}

function computeHeuristicRisk(url: string, wallet: WalletContext): number {
    let s = 0;
    if (/@|%40/i.test(url)) s += 28;
    try {
        const h = new URL(url).hostname;
        const ent = shannonEntropy(h.replace(/\./g, ""));
        if (ent >= 4.1) s += 24; else if (ent >= 3.6) s += 14;
        s += typosquatScore(h);
    } catch { /* ignore */ }
    if (wallet.is_approval_signature) s += 24;
    if (wallet.is_unlimited_approval) s += 24;
    if (url.startsWith("http://")) s += 8;
    return clamp(s, 0, 100);
}

// ─── DOM Overlay ─────────────────────────────────────────────────────────────
function createOverlay(): void {
    overlayRoot = document.createElement("div");
    overlayRoot.id = "rdps-kaad-overlay";
    Object.assign(overlayRoot.style, {
        position: "fixed", inset: "0", zIndex: "2147483646",
        pointerEvents: "none", background: "transparent", overflow: "hidden",
    });
    document.documentElement.appendChild(overlayRoot);
}

function createBlocker(): void {
    blocker = document.createElement("div");
    blocker.id = "rdps-kaad-blocker";
    Object.assign(blocker.style, {
        position: "fixed", display: "none", zIndex: "2147483647",
        border: "2px solid #ff3b3b", background: "rgba(255,20,20,0.18)",
        backdropFilter: "blur(4px)", pointerEvents: "auto",
        color: "#fff", fontFamily: "ui-monospace,monospace",
        fontSize: "12px", padding: "10px", boxSizing: "border-box",
        borderRadius: "6px", letterSpacing: "0.5px",
    });
    blocker.innerHTML = `
    <div style="font-weight:700;font-size:14px;margin-bottom:4px">
      🚨 RDPS·KAAD — THREAT BLOCKED
    </div>
    <div id="rdps-blocker-reason" style="opacity:.85;font-size:11px">Suspicious action intercepted</div>`;
    document.documentElement.appendChild(blocker);
}

function createHUD(): void {
    hud = document.createElement("div");
    hud.id = "rdps-kaad-hud";
    Object.assign(hud.style, {
        position: "fixed", bottom: "16px", left: "16px", zIndex: "2147483645",
        color: "#00f5ff", fontFamily: "ui-monospace,monospace", fontSize: "11px",
        background: "rgba(0,8,18,0.72)", backdropFilter: "blur(8px)",
        border: "1px solid rgba(0,245,255,0.25)", borderRadius: "8px",
        padding: "6px 10px", pointerEvents: "none", letterSpacing: "0.4px",
        transition: "opacity 0.4s",
    });
    hud.innerHTML = `<span id="rdps-hud-icon">🛡</span> <span id="rdps-hud-text">RDPS Guardian · Standby</span>`;
    document.documentElement.appendChild(hud);
}

function updateHUD(state: RobotState, score: number): void {
    const icon = document.getElementById("rdps-hud-icon");
    const text = document.getElementById("rdps-hud-text");
    if (!icon || !text) return;
    if (state === "IDLE") {
        icon.textContent = "🛡"; text.textContent = "Guardian · Clear";
        hud.style.borderColor = "rgba(0,245,255,0.25)";
        hud.style.color = "#00f5ff";
    } else if (state === "SCANNING") {
        icon.textContent = "🔍"; text.textContent = `Scanning · Risk ${score}%`;
        hud.style.borderColor = "rgba(180,255,80,0.4)";
        hud.style.color = "#a6ff45";
    } else {
        icon.textContent = "🚨"; text.textContent = `CRISIS · Risk ${score}%`;
        hud.style.borderColor = "rgba(255,60,60,0.5)";
        hud.style.color = "#ff5555";
    }
}

// ─── Crisis Blocker ───────────────────────────────────────────────────────────
function activateBlocker(reason?: string): void {
    const reasonEl = document.getElementById("rdps-blocker-reason");
    if (reasonEl && reason) reasonEl.textContent = reason;
    Object.assign(blocker.style, {
        display: "block", left: `${window.innerWidth / 2 - 160}px`,
        top: `${window.innerHeight / 2 - 60}px`, width: "320px", height: "120px",
    });
    if (STATE.blockerTimer) clearTimeout(STATE.blockerTimer);
    STATE.blockerTimer = setTimeout(() => { blocker.style.display = "none"; }, 5000);
}

function clearBlocker(): void {
    blocker.style.display = "none";
    if (STATE.blockerTimer) { clearTimeout(STATE.blockerTimer); STATE.blockerTimer = null; }
}

// ─── Robot Builder ────────────────────────────────────────────────────────────
function buildRobot(): RobotParts {
    const root = new THREE.Group();
    const rig = new THREE.Group();
    root.add(rig);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x39d2ff, flatShading: true });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x9ef9ff, flatShading: true });
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x1c6a94, flatShading: true });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });

    const body = new THREE.Mesh(new THREE.BoxGeometry(56, 66, 38), bodyMat);
    rig.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(50, 38, 34), headMat);
    head.position.set(0, 52, 2);
    rig.add(head);

    const mkEye = (x: number) => {
        const e = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 3), eyeMat.clone());
        e.position.set(x, 55, 20);
        rig.add(e);
    };
    mkEye(-12); mkEye(12);

    const armLeft = new THREE.Mesh(new THREE.BoxGeometry(14, 46, 14), limbMat);
    armLeft.position.set(-40, 4, 0);
    rig.add(armLeft);
    const armRight = armLeft.clone();
    armRight.position.set(40, 4, 0);
    rig.add(armRight);

    const legLeft = new THREE.Mesh(new THREE.BoxGeometry(16, 34, 16), limbMat);
    legLeft.position.set(-13, -50, 0);
    rig.add(legLeft);
    const legRight = legLeft.clone();
    legRight.position.set(13, -50, 0);
    rig.add(legRight);

    const antennaStem = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 16, 6), limbMat);
    antennaStem.position.set(0, 80, 0);
    rig.add(antennaStem);

    const antTipMat = new THREE.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x003d4a, flatShading: true });
    const antennaTip = new THREE.Mesh(new THREE.OctahedronGeometry(5, 0), antTipMat);
    antennaTip.position.set(0, 90, 0);
    rig.add(antennaTip);

    const scanRing = new THREE.Mesh(
        new THREE.TorusGeometry(50, 2.8, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x00fff0, transparent: true, opacity: 0.85 })
    );
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.set(0, 12, 0);
    scanRing.visible = false;
    rig.add(scanRing);

    const crisisShield = new THREE.Mesh(
        new THREE.CircleGeometry(68, 6),
        new THREE.MeshBasicMaterial({ color: 0xff2d2d, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    crisisShield.position.set(0, 0, -20);
    crisisShield.visible = false;
    rig.add(crisisShield);

    return { root, rig, armLeft, armRight, legLeft, legRight, antennaTip, scanRing, crisisShield, eyeMat, bodyMat, headMat, limbMat };
}

// ─── Scene Init ───────────────────────────────────────────────────────────────
function initScene(): void {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0, 0);
    Object.assign(renderer.domElement.style, { width: "100%", height: "100%", pointerEvents: "none" });
    overlayRoot.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(
        -window.innerWidth / 2, window.innerWidth / 2,
        window.innerHeight / 2, -window.innerHeight / 2, 0.1, 2000
    );
    camera.position.set(0, 0, 800);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(180, 220, 200);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x00f5ff, 0.35);
    rim.position.set(-220, 80, 140);
    scene.add(rim);

    robot = buildRobot();
    scene.add(robot.root);
    setRobotPos(STATE.position.x, STATE.position.y);
}

function setRobotPos(sx: number, sy: number): void {
    const w = toWorld(sx, sy);
    robot.root.position.set(w.x, w.y, 0);
}

// ─── Palette ──────────────────────────────────────────────────────────────────
function applyPalette(state: RobotState): void {
    const em = getEmotionByScore(STATE.riskScore);
    robot.bodyMat.color.setHex(em.color_body);
    robot.headMat.color.setHex(em.color_head);
    robot.limbMat.color.setHex(em.color_limb);
    robot.eyeMat.color.setHex(em.color_eye);
    (robot.antennaTip.material as THREE.MeshStandardMaterial).color.setHex(em.color_eye);
    robot.scanRing.visible = state === "SCANNING";
    robot.crisisShield.visible = state === "CRISIS";
}

// ─── Animations ───────────────────────────────────────────────────────────────
function animateRobot(dt: number): void {
    STATE.animTime += dt;
    const t = STATE.animTime;

    if (STATE.emotion === "IDLE") {
        // Gentle floating bob + slow Y rotation
        robot.rig.position.y = Math.sin(t * 1.4) * 4;
        robot.rig.rotation.y = Math.sin(t * 0.7) * 0.12;
        robot.armLeft.rotation.z = 0.15 + Math.sin(t * 1.4) * 0.08;
        robot.armRight.rotation.z = -0.15 - Math.sin(t * 1.4) * 0.08;

    } else if (STATE.emotion === "SCANNING") {
        // Energetic spin ring + head tilt look-around
        robot.rig.position.y = Math.sin(t * 2.2) * 6;
        robot.rig.rotation.y = Math.sin(t * 1.5) * 0.35;
        robot.scanRing.rotation.z += dt * 2.5;
        robot.armLeft.rotation.z = 0.4 + Math.sin(t * 2.2) * 0.2;
        robot.armRight.rotation.z = -0.4 - Math.sin(t * 2.2) * 0.2;
        // Flip legs slightly for running effect
        robot.legLeft.rotation.x = Math.sin(t * 2.2) * 0.18;
        robot.legRight.rotation.x = -Math.sin(t * 2.2) * 0.18;

    } else {
        // Crisis: rapid shake + shield pulse
        robot.rig.position.x = Math.sin(t * 18) * 3;
        robot.rig.position.y = Math.sin(t * 14) * 3;
        robot.rig.rotation.y = Math.sin(t * 8) * 0.18;
        robot.crisisShield.rotation.z += dt * 1.2;
        (robot.crisisShield.material as THREE.MeshBasicMaterial).opacity =
            0.18 + Math.sin(t * 5) * 0.10;
        robot.armLeft.rotation.z = 0.6 + Math.sin(t * 8) * 0.3;
        robot.armRight.rotation.z = -0.6 - Math.sin(t * 8) * 0.3;
    }

    // Antenna tip pulse always
    robot.antennaTip.scale.setScalar(1 + Math.sin(t * 3) * 0.15);
}

// ─── Render Loop ─────────────────────────────────────────────────────────────
let lastFrame = 0;
function renderLoop(ts: number): void {
    animFrameHandle = requestAnimationFrame(renderLoop);
    const dt = Math.min((ts - lastFrame) / 1000, 0.05);
    lastFrame = ts;

    // Smooth movement
    const dx = STATE.target.x - STATE.position.x;
    const dy = STATE.target.y - STATE.position.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.4) {
        const step = Math.min(dist, STATE.speedPxPerSec * dt);
        STATE.position.x += (dx / dist) * step;
        STATE.position.y += (dy / dist) * step;
        setRobotPos(STATE.position.x, STATE.position.y);
    }

    animateRobot(dt);
    renderer.render(scene, camera);
}

// ─── Emotion Transition ───────────────────────────────────────────────────────
function setEmotion(score: number, reason?: string): void {
    STATE.riskScore = clamp(Math.round(score), 0, 100);
    const em = getEmotionByScore(STATE.riskScore);
    const newState = em.state;
    if (newState !== STATE.emotion) {
        STATE.emotion = newState;
        applyPalette(newState);
    }
    STATE.speedPxPerSec = em.move_speed_px;
    updateHUD(newState, STATE.riskScore);
    if (em.physical_block) activateBlocker(reason);
    else clearBlocker();
}

// ─── Background API ──────────────────────────────────────────────────────────
async function analyzeViaBackground(url: string, microDetails?: Partial<MicroDetails>): Promise<void> {
    const now = Date.now();
    if (now - STATE.lastScanTs < MIN_SCAN_INTERVAL_MS) return;
    STATE.lastScanTs = now;

    const msg: BgMessageType = { type: "ANALYZE_URL", url, micro_details: microDetails };
    const resp: BgResponse = await new Promise((res) =>
        chrome.runtime.sendMessage(msg, res)
    );

    if (resp?.ok && resp.data) {
        const data = resp.data as ExtensionApiResponse;
        setEmotion(data.risk_score_pct, data.threat_summary[0]);
        // Move robot toward page centre on threat
        if (data.robot_state !== "IDLE") {
            STATE.target = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.3 };
        }
    }
}

// ─── Heuristic Pre-Check ──────────────────────────────────────────────────────
function runHeuristic(wallet: WalletContext): void {
    const score = computeHeuristicRisk(location.href, wallet);
    // Locally update emotion immediately; backend will refine
    setEmotion(score);
    if (score >= MIN_HEURISTIC_TO_DISPATCH) {
        queueScan(wallet);
    }
}

// Reuses STATE.pendingTimer for debouncing scans
function queueScan(wallet?: WalletContext, delayMs = 120): void {
    if (STATE.pendingTimer) clearTimeout(STATE.pendingTimer);
    STATE.pendingTimer = setTimeout(() => {
        STATE.pendingTimer = null;
        const microDetails: Partial<MicroDetails> = {
            trigger: "content_script",
            page_url: location.href,
            page_title: document.title,
            hostname: new URL(location.href).hostname,
            url_has_at_symbol: /@|%40/i.test(location.href),
            wallet: wallet ?? {
                method: null, selector: null, signature_name: null,
                is_approval_signature: false, is_unlimited_approval: false,
                transaction_to: null, transaction_data: null,
            },
        };
        analyzeViaBackground(location.href, microDetails);
    }, delayMs);
}

// ─── DOM Event Listeners ─────────────────────────────────────────────────────
function handleClick(e: MouseEvent): void {
    const target = (e.target as Element)?.closest("button, a, input[type='submit'], [role='button']");
    if (!target) return;
    const label = (
        (target as HTMLElement).innerText ||
        target.getAttribute("aria-label") ||
        ((target as HTMLInputElement).value ?? "")
    ).toLowerCase();
    if (/(login|sign.?in|connect|wallet|approve|confirm|unlock|submit|swap|permit)/i.test(label)) {
        runHeuristic({
            method: null, selector: null, signature_name: null,
            is_approval_signature: false, is_unlimited_approval: false,
            transaction_to: null, transaction_data: null,
        });
    }
}

function handleSubmit(): void {
    runHeuristic({
        method: null, selector: null, signature_name: null,
        is_approval_signature: false, is_unlimited_approval: false,
        transaction_to: null, transaction_data: null,
    });
}

function handlePasswordFocus(e: FocusEvent): void {
    if ((e.target as HTMLInputElement)?.type === "password") runHeuristic({
        method: null, selector: null, signature_name: null,
        is_approval_signature: false, is_unlimited_approval: false,
        transaction_to: null, transaction_data: null,
    });
}

function handleWalletMessage(e: MessageEvent): void {
    const ev = parseWalletMessage(e);
    if (!ev) return;
    if (ev.isApproval || ev.method.includes("sign") || ev.method.includes("sendTransaction")) {
        const wallet: WalletContext = {
            method: ev.method,
            selector: ev.selector,
            signature_name: ev.sigName,
            is_approval_signature: ev.isApproval,
            is_unlimited_approval: ev.isUnlimited,
            transaction_to: ev.txTo,
            transaction_data: ev.txData,
        };
        runHeuristic(wallet);
    }
}

// ─── Resize ───────────────────────────────────────────────────────────────────
function handleResize(): void {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.left = -window.innerWidth / 2;
    camera.right = window.innerWidth / 2;
    camera.top = window.innerHeight / 2;
    camera.bottom = -window.innerHeight / 2;
    camera.updateProjectionMatrix();
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────
function boot(): void {
    createOverlay();
    createBlocker();
    createHUD();
    initScene();
    injectWeb3Sniffer();

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSubmit, true);
    document.addEventListener("focusin", handlePasswordFocus, true);
    window.addEventListener("message", handleWalletMessage);
    window.addEventListener("resize", handleResize);

    requestAnimationFrame(renderLoop);
    // Initial page scan
    queueScan(undefined, 1200);
}

boot();
