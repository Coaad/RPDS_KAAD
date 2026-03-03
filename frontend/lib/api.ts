// RPDS – API Client
// All fetch calls use AbortController for cancellation.

const API_BASE =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface ThreatReason {
    factor: string;
    impact: string;
}

export interface EngineDetail {
    hit?: boolean;
    matched?: string | null;
    score?: number;
    available?: boolean;
    calibrated?: boolean;
    model_type?: string;
}

export interface AnalysisResult {
    engine: string;
    architect: string;
    mode: string;
    url: string;
    final_verdict: "SAFE" | "SUSPICIOUS" | "HIGH RISK" | "CRITICAL" | "ERROR";
    final_score: number;
    confidence_class: string;
    engines: {
        whitelist: EngineDetail;
        blacklist: EngineDetail;
        cnn: EngineDetail;
        tree: EngineDetail;
    };
    threat_reasoning: ThreatReason[];
    structural_analysis: {
        entropy: number;
        numeric_ratio: number;
        subdomain_depth: number;
        has_suspicious_keyword: boolean;
        tld_risk_score: number;
        url_length: number;
        has_ip_host: boolean;
        path_depth: number;
        structural_risk_score: number;
    };
    threat_signature: string;
    model_version: string;
    analysis_time_ms: number;
}

export interface AnalyzeResponse {
    results: AnalysisResult[];
    total: number;
    request_time_ms: number;
}

export interface HealthStatus {
    status: string;
    models_loaded: Record<string, boolean>;
    online: boolean;
    model_version: string;
    architect: string;
}

export async function analyzeUrls(
    urls: string[],
    signal?: AbortSignal
): Promise<AnalyzeResponse> {
    const response = await fetch(`${API_BASE}/api/v1/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
        signal,
    });
    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(
            err?.detail || err?.error || `Server error ${response.status}`
        );
    }
    return response.json();
}

export async function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
    const response = await fetch(`${API_BASE}/api/v1/health`, { signal });
    if (!response.ok) throw new Error("Health check failed");
    return response.json();
}
