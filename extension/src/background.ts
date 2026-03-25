/**
 * RDPS_KAAD — Background Service Worker (Manifest V3)
 *
 * Responsibilities:
 *  1. API calls to the backend (bypasses page CSP)
 *  2. Tab state management via chrome.storage.session
 *  3. First-run onboarding tab
 *  4. Chrome notification on CRISIS state
 */

import type {
    BgMessageType,
    BgResponse,
    ExtensionApiResponse,
    MicroDetails,
    TabState,
    RobotState,
    VerdictLabel,
} from "./types";

const API_BASE = "http://127.0.0.1:8000";
const API_TIMEOUT_MS = 3000;

// ── First-run onboarding ─────────────────────────────────────────────────────
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === "install") {
        chrome.tabs.create({
            url: chrome.runtime.getURL("onboarding.html"),
        });
    }
});

// ── Message handler ──────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener(
    (message: BgMessageType, sender, sendResponse: (r: BgResponse) => void) => {
        handleMessage(message, sender.tab?.id).then(sendResponse).catch((err) => {
            sendResponse({ ok: false, error: String(err) });
        });
        return true; // keep message channel open for async response
    }
);

async function handleMessage(
    message: BgMessageType,
    tabId?: number
): Promise<BgResponse> {
    switch (message.type) {
        case "ANALYZE_URL":
            return analyzeUrl(message.url, message.micro_details, tabId);

        case "SUBMIT_FEEDBACK":
            return submitFeedback(
                message.url,
                message.verdict_override,
                message.user_label,
                message.comment
            );

        case "GET_PAGE_STATE":
            return getPageState(tabId);

        case "OPEN_ONBOARDING":
            chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
            return { ok: true };

        default:
            return { ok: false, error: "Unknown message type" };
    }
}

// ── Analyze URL ──────────────────────────────────────────────────────────────
async function analyzeUrl(
    url: string,
    micro_details?: Partial<unknown>,
    tabId?: number
): Promise<BgResponse> {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
        const res = await fetch(`${API_BASE}/api/v1/analyze-extension`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-RDPS-Source": "extension" },
            body: JSON.stringify({ urls: [url], micro_details, source: "rdps_kaad_extension" }),
            signal: controller.signal,
        });
        clearTimeout(tid);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: ExtensionApiResponse = await res.json();

        // Persist state for the popup to read
        if (tabId !== undefined) {
            const state: TabState = {
                url,
                robot_state: data.robot_state,
                risk_score_pct: data.risk_score_pct,
                final_verdict: data.final_verdict as VerdictLabel,
                confidence_class: data.confidence_class,
                threat_summary: data.threat_summary,
                last_scan_ms: Date.now(),
            };
            await chrome.storage.session.set({ [`tab_${tabId}`]: state });
        }

        // Badge + notification on CRISIS
        if (tabId !== undefined) {
            const label =
                data.robot_state === "CRISIS"
                    ? "⚠"
                    : data.robot_state === "SCANNING"
                        ? "🔍"
                        : "";
            await chrome.action.setBadgeText({ text: label, tabId });
            await chrome.action.setBadgeBackgroundColor({
                color: data.robot_state === "CRISIS" ? "#ff3333" : "#22cc99",
                tabId,
            });

            if (data.robot_state === "CRISIS") {
                chrome.notifications.create({
                    type: "basic",
                    iconUrl: chrome.runtime.getURL("assets/icon-48.png"),
                    title: "🚨 RDPS·KAAD — Threat Detected",
                    message: `Risk: ${data.risk_score_pct}% · ${data.final_verdict}\n${data.threat_summary[0] ?? ""}`,
                    priority: 2,
                });
            }
        }

        return { ok: true, data };
    } catch (err) {
        clearTimeout(tid);
        return { ok: false, error: String(err) };
    }
}

// ── Submit Feedback ──────────────────────────────────────────────────────────
async function submitFeedback(
    url: string,
    verdict_override: string,
    user_label: string,
    comment?: string
): Promise<BgResponse> {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
        const res = await fetch(`${API_BASE}/api/v1/feedback`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-RDPS-Source": "extension" },
            body: JSON.stringify({ url, verdict_override, user_label, source: "extension_popup", comment }),
            signal: controller.signal,
        });
        clearTimeout(tid);
        const data = await res.json();
        return { ok: res.ok, data };
    } catch (err) {
        clearTimeout(tid);
        return { ok: false, error: String(err) };
    }
}

// ── Get Tab State ─────────────────────────────────────────────────────────────
async function getPageState(tabId?: number): Promise<BgResponse> {
    if (tabId === undefined) return { ok: false, error: "No tab ID" };
    const result = await chrome.storage.session.get(`tab_${tabId}`);
    const state: TabState | undefined = result[`tab_${tabId}`];
    return { ok: true, data: state ?? null };
}
