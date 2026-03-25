/**
 * RDPS_KAAD — Shared TypeScript Types
 * Used across content_script, background, popup, and onboarding.
 */

export type RobotState = "IDLE" | "SCANNING" | "CRISIS";
export type VerdictLabel = "SAFE" | "SUSPICIOUS" | "HIGH RISK" | "CRITICAL" | "ERROR" | "UNKNOWN";
export type UserLabel = "safe" | "phishing" | "unknown";

export interface EmotionEntry {
    state: RobotState;
    score_range: [number, number];
    animation: string;
    expression: string;
    move_speed_px: number;
    physical_block: boolean;
    color_body: number;
    color_head: number;
    color_limb: number;
    color_eye: number;
}

export interface MicroDetails {
    trigger: string;
    event_timestamp: string;
    page_title: string;
    page_url: string;
    hostname: string;
    url_has_at_symbol: boolean;
    hostname_entropy: number;
    typosquat: {
        score: number;
        closest_brand: string | null;
        distance: number | null;
    };
    wallet: WalletContext;
    dom: DomSignals;
    heuristic_risk: number;
}

export interface WalletContext {
    method: string | null;
    selector: string | null;
    signature_name: string | null;
    is_approval_signature: boolean;
    is_unlimited_approval: boolean;
    transaction_to: string | null;
    transaction_data: string | null;
}

export interface DomSignals {
    has_password_field: boolean;
    is_https: boolean;
    focused_tag: string | null;
}

// Backend response from /api/v1/analyze-extension
export interface ExtensionApiResponse {
    robot_state: RobotState;
    risk_score_pct: number;
    final_verdict: VerdictLabel;
    confidence_class: string;
    threat_summary: string[];
    analysis_time_ms: number;
    model_version: string;
    source: string;
}

// Message types for content ↔ background communication
export type BgMessageType =
    | { type: "ANALYZE_URL"; url: string; micro_details?: Partial<MicroDetails> }
    | { type: "SUBMIT_FEEDBACK"; url: string; verdict_override: string; user_label: UserLabel; comment?: string }
    | { type: "GET_PAGE_STATE" }
    | { type: "OPEN_ONBOARDING" };

export interface BgResponse {
    ok: boolean;
    data?: unknown;
    error?: string;
}

// State stored per-tab in chrome.storage.session
export interface TabState {
    url: string;
    robot_state: RobotState;
    risk_score_pct: number;
    final_verdict: VerdictLabel;
    confidence_class: string;
    threat_summary: string[];
    last_scan_ms: number;
}
