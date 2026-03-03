"use client";
// ThreatReasoningPanel v2 – severity bars, animated reveal, impact scoring
import { motion, AnimatePresence } from "framer-motion";
import type { ThreatReason } from "@/lib/api";
import { useState } from "react";

interface Props { reasons: ThreatReason[]; verdict: string; }

// Assign approximate severity weight to each reason factor
function factorSeverity(factor: string): number {
    const f = factor.toLowerCase();
    if (f.includes("blacklist")) return 1.0;
    if (f.includes("critical")) return 0.95;
    if (f.includes("@")) return 0.90;
    if (f.includes("ip address") || f.includes("raw ip")) return 0.88;
    if (f.includes("impersonation") || f.includes("brand")) return 0.85;
    if (f.includes("homoglyph") || f.includes("cyrillic")) return 0.82;
    if (f.includes("punycode") || f.includes("idn")) return 0.80;
    if (f.includes("hex-encod")) return 0.70;
    if (f.includes("cnn")) return 0.65;
    if (f.includes("lexical") || f.includes("tree")) return 0.60;
    if (f.includes("tld")) return 0.55;
    if (f.includes("entropy")) return 0.50;
    if (f.includes("subdomain")) return 0.45;
    if (f.includes("keyword")) return 0.40;
    if (f.includes("dot") || f.includes("slash")) return 0.35;
    if (f.includes("numeric")) return 0.30;
    if (f.includes("whitelist") || f.includes("no threat")) return 0.0;
    return 0.35;
}

function severityColor(s: number): string {
    if (s >= 0.85) return "#ff3b5c";
    if (s >= 0.65) return "#ff8c00";
    if (s >= 0.40) return "#ffd700";
    if (s === 0.0) return "#39ff14";
    return "#00d4ff";
}

function verdictBadgeColor(v: string) {
    switch (v) {
        case "SAFE": return { bg: "#39ff1410", border: "#39ff1440", text: "#39ff14" };
        case "SUSPICIOUS": return { bg: "#ffd70010", border: "#ffd70040", text: "#ffd700" };
        case "HIGH RISK": return { bg: "#ff8c0010", border: "#ff8c0040", text: "#ff8c00" };
        case "CRITICAL": return { bg: "#ff3b5c15", border: "#ff3b5c50", text: "#ff3b5c" };
        default: return { bg: "#6b7a9e10", border: "#6b7a9e40", text: "#6b7a9e" };
    }
}

export default function ThreatReasoningPanel({ reasons, verdict }: Props) {
    const [expanded, setExpanded] = useState(true);
    const colors = verdictBadgeColor(verdict);

    // Sort by severity desc (highest impact first)
    const sorted = [...reasons].sort((a, b) => factorSeverity(b.factor) - factorSeverity(a.factor));
    const maxSev = Math.max(...sorted.map(r => factorSeverity(r.factor)), 0.01);

    return (
        <div className="glass rounded-2xl overflow-hidden">
            {/* Header */}
            <button
                onClick={() => setExpanded(p => !p)}
                className="w-full flex items-center justify-between px-5 py-4
                           hover:bg-white/[0.02] transition-colors"
                aria-expanded={expanded}
            >
                <div className="flex items-center gap-2">
                    <span className="text-cyber-accent text-sm font-semibold tracking-wide">
                        ⚡ Threat Reasoning
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                        style={{ color: colors.text, background: colors.bg, border: `1px solid ${colors.border}` }}>
                        {sorted.length} factor{sorted.length !== 1 ? "s" : ""}
                    </span>
                    {/* Highest severity badge */}
                    {sorted.length > 0 && (() => {
                        const top = factorSeverity(sorted[0].factor);
                        const c = severityColor(top);
                        return top > 0 ? (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border"
                                style={{ color: c, borderColor: `${c}40`, backgroundColor: `${c}10` }}>
                                Max severity {(top * 100).toFixed(0)}%
                            </span>
                        ) : null;
                    })()}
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
                        transition={{ duration: 0.28 }}
                        className="overflow-hidden"
                    >
                        <ul className="px-5 pb-5 flex flex-col gap-4">
                            {sorted.map((r, i) => {
                                const sev = factorSeverity(r.factor);
                                const color = severityColor(sev);

                                return (
                                    <motion.li
                                        key={i}
                                        initial={{ opacity: 0, x: -12 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: i * 0.07, type: "spring", stiffness: 320, damping: 28 }}
                                        className="flex gap-3 items-start"
                                    >
                                        {/* Severity indicator dot */}
                                        <div className="flex flex-col items-center gap-1 pt-1 shrink-0">
                                            <motion.div
                                                className="w-2.5 h-2.5 rounded-full"
                                                style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}80` }}
                                                animate={{ scale: [1, 1.25, 1] }}
                                                transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.2 }}
                                            />
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            {/* Factor title */}
                                            <p className="text-cyber-text text-sm font-medium leading-snug">{r.factor}</p>
                                            {/* Impact detail */}
                                            <p className="text-cyber-muted text-xs mt-0.5 leading-relaxed">{r.impact}</p>

                                            {/* Severity bar */}
                                            {sev > 0 && (
                                                <div className="mt-2 flex items-center gap-2">
                                                    <div className="relative flex-1 h-1 bg-cyber-border rounded-full overflow-hidden">
                                                        <motion.div
                                                            className="absolute inset-y-0 left-0 rounded-full"
                                                            style={{ backgroundColor: color, boxShadow: `0 0 4px ${color}60` }}
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${(sev / maxSev) * 100}%` }}
                                                            transition={{ delay: i * 0.07 + 0.2, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                                                        />
                                                    </div>
                                                    <span className="text-[9px] font-mono shrink-0" style={{ color }}>
                                                        {(sev * 100).toFixed(0)}%
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </motion.li>
                                );
                            })}
                        </ul>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
