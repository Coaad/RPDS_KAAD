"use client";
// ResultCard v2 – 3D tilt on hover, full 24-feature transparency, precision scores
import { useState, useRef } from "react";
import { motion, useMotionValue, useTransform, AnimatePresence } from "framer-motion";
import type { AnalysisResult } from "@/lib/api";
import RiskGauge from "./RiskGauge";
import EngineCards from "./EngineCards";
import ThreatReasoningPanel from "./ThreatReasoningPanel";
import StructuralDetails from "./StructuralDetails";

interface Props { result: AnalysisResult; index: number; }

function verdictGradient(v: string): string {
    switch (v) {
        case "SAFE": return "from-cyber-green/5   via-transparent to-transparent border-cyber-green/20";
        case "SUSPICIOUS": return "from-cyber-yellow/5  via-transparent to-transparent border-cyber-yellow/20";
        case "HIGH RISK": return "from-cyber-orange/5  via-transparent to-transparent border-cyber-orange/20";
        case "CRITICAL": return "from-cyber-red/5     via-transparent to-transparent border-cyber-red/20";
        default: return "from-cyber-border/30 via-transparent to-transparent border-cyber-border/40";
    }
}
function verdictAccent(v: string): string {
    switch (v) {
        case "SAFE": return "#39ff14";
        case "SUSPICIOUS": return "#ffd700";
        case "HIGH RISK": return "#ff8c00";
        case "CRITICAL": return "#ff3b5c";
        default: return "#6b7a9e";
    }
}

// Quick summary stat chips (5 top-level, always visible)
function QuickStats({ analysis }: { analysis: Record<string, unknown> }) {
    const raw = analysis as any;
    const items = [
        { label: "Entropy", value: raw.entropy?.toFixed(2) ?? "—" },
        { label: "Num Ratio", value: ((raw.numeric_ratio ?? 0) * 100).toFixed(1) + "%" },
        { label: "Subdomains", value: String(raw.subdomain_depth ?? 0) },
        { label: "TLD Risk", value: ((raw.tld_risk_score ?? 0) * 100).toFixed(0) + "%" },
        { label: "Struct Risk", value: ((raw.structural_risk_score ?? 0) * 100).toFixed(1) + "%" },
    ];
    return (
        <div className="grid grid-cols-5 gap-2">
            {items.map((item, i) => (
                <motion.div
                    key={item.label}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.06 + 0.2 }}
                    className="bg-cyber-bg/40 border border-cyber-border rounded-lg px-2 py-2 text-center"
                >
                    <p className="text-[9px] text-cyber-muted">{item.label}</p>
                    <p className="text-[13px] font-bold text-cyber-text font-mono mt-0.5">{item.value}</p>
                </motion.div>
            ))}
        </div>
    );
}

// Flag pills row
function FlagPills({ analysis }: { analysis: Record<string, unknown> }) {
    const raw = analysis as any;
    const flags: { label: string; active: boolean; color: string }[] = [
        { label: "⚠ Keyword", active: Boolean(raw.has_suspicious_keyword), color: "#ffd700" },
        { label: "🔢 IP Host", active: Boolean(raw.has_ip_host), color: "#ff8c00" },
        { label: "🎭 @ Trick", active: Boolean(raw.has_at_trick), color: "#ff3b5c" },
        { label: "🌐 Punycode", active: Boolean(raw.has_punycode), color: "#ff8c00" },
        { label: "🔏 Hex Encoding", active: Boolean(raw.has_hex_encoding), color: "#ffd700" },
        { label: "🔤 Homoglyph", active: Boolean(raw.has_confusable_unicode), color: "#ff3b5c" },
        { label: "↩ Double Slash", active: Boolean(raw.has_double_slash_redirect || raw.has_double_slash), color: "#ff8c00" },
        { label: `👥 ${raw.impersonated_brand ?? ""}`, active: Boolean(raw.impersonated_brand), color: "#ff3b5c" },
    ].filter(f => f.active || f.label.includes("✓"));

    const active = flags.filter(f => f.active || !f.label.startsWith("✓"));
    const shown = active.filter(f => f.active);

    if (!shown.length) {
        return (
            <span className="text-[10px] text-cyber-muted border border-cyber-border px-2 py-0.5 rounded-full">
                ✓ No structural flags
            </span>
        );
    }
    return (
        <div className="flex flex-wrap gap-1.5">
            {shown.map((f, i) => (
                <motion.span
                    key={f.label}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="text-[10px] px-2 py-0.5 rounded-full border font-mono"
                    style={{
                        color: f.color,
                        borderColor: `${f.color}40`,
                        backgroundColor: `${f.color}12`,
                    }}
                >
                    {f.label}
                </motion.span>
            ))}
        </div>
    );
}

export default function ResultCard({ result, index }: Props) {
    const [showRaw, setShowRaw] = useState(false);
    const gradient = verdictGradient(result.final_verdict);
    const accent = verdictAccent(result.final_verdict);
    const isError = result.final_verdict === "ERROR";
    const cardRef = useRef<HTMLDivElement>(null);

    // 3D tilt via mouse tracking
    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);
    const rotX = useTransform(mouseY, [-0.5, 0.5], [3, -3]);
    const rotY = useTransform(mouseX, [-0.5, 0.5], [-3, 3]);

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
        mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
    };
    const resetTilt = () => { mouseX.set(0); mouseY.set(0); };

    return (
        <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: index * 0.09, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            style={{ perspective: "1200px" }}
            onMouseMove={handleMouseMove}
            onMouseLeave={resetTilt}
        >
            {/* 3D-tilt container */}
            <motion.div
                ref={cardRef}
                style={{
                    rotateX: rotX,
                    rotateY: rotY,
                    transformStyle: "preserve-3d",
                }}
                transition={{ type: "spring", stiffness: 280, damping: 30 }}
                className={`glass rounded-2xl border bg-gradient-to-b ${gradient} overflow-hidden`}
            >
                {/* ── Top accent line (verdict colour) */}
                <motion.div
                    className="h-[2px] w-full"
                    style={{ background: `linear-gradient(90deg, transparent, ${accent}80, transparent)` }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: index * 0.09 + 0.2, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                />

                {/* ── Header row */}
                <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-cyber-muted font-mono tracking-widest uppercase mb-1">
                            Analysed URL
                        </p>
                        <p className="text-sm font-mono text-cyber-text break-all" title={result.url}>
                            {result.url}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-2 text-[10px] font-mono text-cyber-muted">
                            <span>Mode: <span className="text-cyber-accent">{result.mode.toUpperCase()}</span></span>
                            <span>·</span>
                            <span>Confidence: <span className="text-cyber-text">{result.confidence_class}</span></span>
                            <span>·</span>
                            <span>{result.analysis_time_ms.toFixed(1)} ms</span>
                            <span>·</span>
                            <span>Score: <span className="font-bold" style={{ color: accent }}>
                                {(result.final_score * 100).toFixed(2)}%
                            </span></span>
                        </div>
                    </div>
                    <RiskGauge
                        score={isError ? -1 : result.final_score}
                        verdict={result.final_verdict}
                        animationDuration={0.9}
                    />
                </div>

                {!isError && (
                    <div className="flex flex-col gap-4 px-5 pb-4">
                        {/* ── Engine cards */}
                        <div>
                            <p className="text-[10px] text-cyber-muted font-mono tracking-widest uppercase mb-2">
                                Engine Breakdown
                            </p>
                            <EngineCards
                                engines={result.engines}
                                mode={result.mode}
                                finalScore={result.final_score}
                            />
                        </div>

                        {/* ── Quick stats strip */}
                        <div>
                            <p className="text-[10px] text-cyber-muted font-mono tracking-widest uppercase mb-2">
                                Structural Analysis
                            </p>
                            <QuickStats analysis={result.structural_analysis as any} />
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                <FlagPills analysis={result.structural_analysis as any} />
                            </div>
                        </div>

                        {/* ── Deep 24-feature panel */}
                        <StructuralDetails
                            analysis={result.structural_analysis as Record<string, unknown>}
                            verdict={result.final_verdict}
                        />

                        {/* ── Threat reasoning */}
                        {result.threat_reasoning.length > 0 && (
                            <ThreatReasoningPanel
                                reasons={result.threat_reasoning}
                                verdict={result.final_verdict}
                            />
                        )}
                    </div>
                )}

                {/* ── Footer */}
                <div className="flex items-center justify-between px-5 py-3 border-t border-cyber-border/60">
                    <p className="text-[9px] font-mono text-cyber-muted/60 truncate max-w-[50%]" title={result.threat_signature}>
                        SHA256: {result.threat_signature.slice(0, 24)}…
                    </p>
                    {!isError && (
                        <button
                            onClick={() => setShowRaw(p => !p)}
                            className="text-[10px] text-cyber-accent/60 hover:text-cyber-accent transition-colors font-mono"
                        >
                            {showRaw ? "Hide JSON" : "View JSON"}
                        </button>
                    )}
                </div>

                {/* ── Raw JSON drawer */}
                <AnimatePresence>
                    {showRaw && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden"
                        >
                            <div className="px-5 pb-5">
                                <pre className="bg-cyber-bg/70 border border-cyber-border rounded-xl p-4
                                               text-[10px] font-mono text-cyber-text/80 overflow-x-auto max-h-64">
                                    {JSON.stringify(result, null, 2)}
                                </pre>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </motion.div>
    );
}
