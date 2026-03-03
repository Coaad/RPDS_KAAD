"use client";
// StructuralDetails – Full 24-feature transparency panel (expandable)
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
    analysis: Record<string, unknown>;
    verdict: string;
}

// Feature metadata: label, description, risk direction, value formatter
const FEATURE_META: Record<string, { label: string; desc: string; higherIsBad: boolean; fmt: (v: unknown) => string }> = {
    entropy: { label: "Shannon Entropy", desc: "Character randomness — DGA domains score >4.5", higherIsBad: true, fmt: v => `${Number(v).toFixed(3)} bits` },
    numeric_ratio: { label: "Numeric Ratio", desc: "Digit fraction in URL — >20% is suspicious", higherIsBad: true, fmt: v => `${(Number(v) * 100).toFixed(1)}%` },
    subdomain_depth: { label: "Subdomain Depth", desc: "Labels before apex — >2 is suspicious", higherIsBad: true, fmt: v => String(v) },
    has_suspicious_keyword: { label: "Suspicious Keyword", desc: "Login, verify, secure, update, etc.", higherIsBad: true, fmt: v => v ? "YES ⚠" : "NO ✓" },
    tld_risk_score: { label: "TLD Risk", desc: ".tk .ml .xyz .biz — higher = riskier", higherIsBad: true, fmt: v => `${(Number(v) * 100).toFixed(0)}%` },
    url_length: { label: "URL Length", desc: ">100 chars is suspicious; >200 is high", higherIsBad: true, fmt: v => `${v} chars` },
    has_ip_host: { label: "IP as Host", desc: "Raw IP instead of domain — immediate red flag", higherIsBad: true, fmt: v => v ? "YES 🔴" : "NO ✓" },
    path_depth: { label: "Path Depth", desc: "Directory nesting level in URL", higherIsBad: false, fmt: v => String(v) },
    special_char_count: { label: "Special Chars", desc: "-, _, @, !, % count — >5 is suspicious", higherIsBad: true, fmt: v => String(v) },
    // Extended features
    has_at_trick: { label: "@ Trick", desc: "Everything before @ ignored by browser", higherIsBad: true, fmt: v => v ? "DETECTED 🔴" : "CLEAR ✓" },
    has_punycode: { label: "Punycode/IDN", desc: "xn-- encoded domain — homograph attack risk", higherIsBad: true, fmt: v => v ? "YES 🟡" : "NO ✓" },
    has_hex_encoding: { label: "Hex-Encoded URL", desc: "%XX chars — keyword obfuscation tactic", higherIsBad: true, fmt: v => v ? "YES 🟡" : "NO ✓" },
    has_confusable_unicode: { label: "Homoglyph Unicode", desc: "Cyrillic/Greek lookalike chars in domain", higherIsBad: true, fmt: v => v ? "YES 🔴" : "NO ✓" },
    brand_impersonation: { label: "Brand Impersonation", desc: "Leet-decoded domain matches known brand", higherIsBad: true, fmt: v => `${(Number(v) * 100).toFixed(0)}%` },
    impersonated_brand: { label: "Targeted Brand", desc: "Brand identified as impersonation target", higherIsBad: true, fmt: v => v ? String(v).toUpperCase() : "NONE" },
    dot_count: { label: "Dot Count", desc: ">4 dots = brand-in-subdomain deception", higherIsBad: true, fmt: v => `${v} dots` },
    slash_count: { label: "Slash Count", desc: ">5 slashes = deep path obfuscation", higherIsBad: true, fmt: v => `${v} slashes` },
    has_double_slash: { label: "Double Slash Redir.", desc: "// outside scheme — browser redirect trick", higherIsBad: true, fmt: v => v ? "DETECTED 🔴" : "CLEAR ✓" },
    normalized_domain: { label: "Normalised Domain", desc: "Domain after Cyrillic + leet-speak decoding", higherIsBad: false, fmt: v => String(v) || "—" },
    homoglyph_risk: { label: "Homoglyph Risk", desc: "Composite lookalike score (0=safe, 1=attack)", higherIsBad: true, fmt: v => `${(Number(v) * 100).toFixed(0)}%` },
    structural_risk_score: { label: "Overall Struct Risk", desc: "Weighted aggregate of all 24 signals", higherIsBad: true, fmt: v => `${(Number(v) * 100).toFixed(1)}%` },
};

function riskBadge(key: string, value: unknown): { color: string; bg: string } {
    const meta = FEATURE_META[key];
    if (!meta) return { color: "#6b7a9e", bg: "#6b7a9e10" };
    if (!meta.higherIsBad) return { color: "#6b7a9e", bg: "#6b7a9e10" };

    let numeric = NaN;
    if (typeof value === "number") numeric = value;
    else if (typeof value === "boolean") numeric = value ? 1 : 0;
    else if (typeof value === "string") numeric = parseFloat(value);

    if (isNaN(numeric)) return { color: "#6b7a9e", bg: "#6b7a9e10" };

    // Normalize known bounded features
    const bounded = ["numeric_ratio", "tld_risk_score", "brand_impersonation", "homoglyph_risk", "structural_risk_score"];
    if (bounded.includes(key)) {
        if (numeric >= 0.7) return { color: "#ff3b5c", bg: "#ff3b5c10" };
        if (numeric >= 0.4) return { color: "#ff8c00", bg: "#ff8c0010" };
        if (numeric >= 0.15) return { color: "#ffd700", bg: "#ffd70010" };
        return { color: "#39ff14", bg: "#39ff1410" };
    }
    // Binary flags
    if (["has_at_trick", "has_ip_host", "has_punycode", "has_confusable_unicode", "has_double_slash", "has_suspicious_keyword", "has_hex_encoding"].includes(key)) {
        return numeric ? { color: "#ff3b5c", bg: "#ff3b5c10" } : { color: "#39ff14", bg: "#39ff1410" };
    }
    return { color: "#6b7a9e", bg: "#6b7a9e10" };
}

export default function StructuralDetails({ analysis, verdict }: Props) {
    const [expanded, setExpanded] = useState(false);

    const features = Object.entries(FEATURE_META)
        .map(([key, meta]) => ({
            key,
            meta,
            value: key in analysis ? analysis[key] : undefined,
        }))
        .filter(f => f.value !== undefined);

    return (
        <div className="glass rounded-2xl overflow-hidden">
            <button
                onClick={() => setExpanded(p => !p)}
                className="w-full flex items-center justify-between px-5 py-4
                           hover:bg-white/[0.02] transition-colors"
                aria-expanded={expanded}
            >
                <div className="flex items-center gap-2">
                    <span className="text-cyber-accent text-sm font-semibold tracking-wide">
                        🔬 Deep Feature Analysis
                    </span>
                    <span className="text-[11px] font-mono text-cyber-muted px-2 py-0.5 rounded border border-cyber-border">
                        {features.length} signals
                    </span>
                </div>
                <motion.span
                    animate={{ rotate: expanded ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                    className="text-cyber-muted text-xs"
                >▼</motion.span>
            </button>

            <AnimatePresence initial={false}>
                {expanded && (
                    <motion.div
                        key="content"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                    >
                        <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {features.map(({ key, meta, value }, i) => {
                                const badge = riskBadge(key, value);
                                const fmt = meta.fmt(value);

                                return (
                                    <motion.div
                                        key={key}
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: i * 0.025, duration: 0.3 }}
                                        className="flex items-start justify-between gap-3 py-2 px-3
                                                   bg-cyber-bg/40 rounded-lg border border-cyber-border/60
                                                   hover:border-cyber-accent/20 transition-colors group"
                                        title={meta.desc}
                                    >
                                        <div className="min-w-0">
                                            <p className="text-[10px] text-cyber-muted group-hover:text-cyber-text/80 transition-colors truncate">{meta.label}</p>
                                            <p className="text-[9px] text-cyber-muted/50 leading-snug mt-0.5 hidden sm:block">{meta.desc}</p>
                                        </div>
                                        <span
                                            className="text-[11px] font-mono font-bold shrink-0 px-2 py-0.5 rounded-md border"
                                            style={{ color: badge.color, backgroundColor: badge.bg, borderColor: `${badge.color}30` }}
                                        >
                                            {fmt}
                                        </span>
                                    </motion.div>
                                );
                            })}
                        </div>
                        <p className="px-5 pb-4 text-[10px] text-cyber-muted/50 font-mono">
                            Hover each row for feature description · All 24 signals logged
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
