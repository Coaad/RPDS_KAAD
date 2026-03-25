/**
 * RDPS_KAAD — Popup Script (TypeScript)
 * Controls the extension popup: risk dashboard + futuristic feedback section.
 */

import type { TabState, BgMessageType, BgResponse, UserLabel } from "./types";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function el<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

function sendBg(msg: BgMessageType): Promise<BgResponse> {
    return new Promise((res) => chrome.runtime.sendMessage(msg, res));
}

// ─── Load tab state from session storage via background ──────────────────────
async function loadState(): Promise<void> {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tabId = tabs[0]?.id;
    if (!tabId) return;

    const resp = await sendBg({ type: "GET_PAGE_STATE" });
    const state: TabState | null = (resp?.data as TabState) ?? null;

    if (!state) {
        setRobotStateUI("IDLE", 0, "SAFE", "LOW", []);
        el("scan-url").textContent = tabs[0]?.url?.slice(0, 52) ?? "—";
        return;
    }

    setRobotStateUI(
        state.robot_state,
        state.risk_score_pct,
        state.final_verdict,
        state.confidence_class,
        state.threat_summary
    );
    el("scan-url").textContent = (state.url ?? "").slice(0, 52);
    el("scan-url").title = state.url ?? "";
    el("scan-time").textContent = state.last_scan_ms
        ? new Date(state.last_scan_ms).toLocaleTimeString()
        : "—";
}

// ─── Render risk dashboard ────────────────────────────────────────────────────
function setRobotStateUI(
    state: string,
    score: number,
    verdict: string,
    confidence: string,
    threats: string[]
): void {
    const stateColors: Record<string, string> = {
        IDLE: "#00f5ff", SCANNING: "#a6ff45", CRISIS: "#ff4c4c",
    };
    const stateIcons: Record<string, string> = {
        IDLE: "🛡", SCANNING: "🔍", CRISIS: "🚨",
    };

    const color = stateColors[state] ?? "#ccc";
    const icon = stateIcons[state] ?? "🤖";

    // State badge
    el("robot-state-badge").textContent = `${icon} ${state}`;
    el("robot-state-badge").style.setProperty("--badge-color", color);

    // Gauge arc
    const gaugePath = el<SVGPathElement>("gauge-arc");
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const progress = score / 100;
    if (gaugePath) {
        gaugePath.style.strokeDasharray = `${circumference}`;
        gaugePath.style.strokeDashoffset = `${circumference * (1 - progress)}`;
        gaugePath.style.stroke = color;
    }
    el("gauge-score").textContent = `${score}%`;
    el("gauge-score").style.color = color;

    // Verdict chip
    el("verdict-chip").textContent = verdict;
    el("verdict-chip").className = `verdict-chip verdict-${verdict.toLowerCase().replace(/\s+/g, "-")}`;
    el("confidence-val").textContent = confidence;

    // Threat list
    const list = el("threat-list");
    list.innerHTML = threats.length
        ? threats.map((t) => `<li>${t}</li>`).join("")
        : "<li style='opacity:.5'>No threats detected</li>";
}

// ─── Feedback section ─────────────────────────────────────────────────────────
async function submitFeedback(userLabel: UserLabel): Promise<void> {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tabs[0]?.url ?? "";
    const comment = el<HTMLTextAreaElement>("feedback-comment").value.trim();

    const verdictMap: Record<UserLabel, string> = {
        safe: "SAFE", phishing: "PHISHING", unknown: "UNKNOWN",
    };

    el("feedback-status").textContent = "Sending…";
    el("feedback-status").className = "feedback-status sending";

    const resp = await sendBg({
        type: "SUBMIT_FEEDBACK",
        url,
        verdict_override: verdictMap[userLabel],
        user_label: userLabel,
        comment: comment || undefined,
    });

    const statusEl = el("feedback-status");
    if (resp?.ok) {
        statusEl.textContent = "✓ Feedback sent — model will learn from this";
        statusEl.className = "feedback-status success";
    } else {
        statusEl.textContent = "✗ Failed to send. Is the backend running?";
        statusEl.className = "feedback-status error";
    }
    setTimeout(() => { statusEl.textContent = ""; statusEl.className = "feedback-status"; }, 4000);
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
    loadState();

    el("btn-safe").addEventListener("click", () => submitFeedback("safe"));
    el("btn-phishing").addEventListener("click", () => submitFeedback("phishing"));

    el("btn-open-onboarding").addEventListener("click", () => {
        sendBg({ type: "OPEN_ONBOARDING" });
        window.close();
    });
});
