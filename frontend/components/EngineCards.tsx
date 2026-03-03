"use client";
// EngineCards v2 – engine scores with contribution weight bars and 3D hover
import { useState } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import type { AnalysisResult } from "@/lib/api";

interface Props {
    engines: AnalysisResult["engines"];
    mode: string;
    finalScore?: number;
}

// Config weights (must match backend config.py)
const W_CNN = 0.35;
const W_TREE = 0.25;
const W_BL = 0.15;
const W_ENT = 0.10;
const W_STR = 0.15;

function scoreColor(s: number): string {
    if (s < 0.3) return "#39ff14";
    if (s < 0.6) return "#ffd700";
    if (s < 0.85) return "#ff8c00";
    return "#ff3b5c";
}

// 3D tilt card wrapper
function TiltCard({ children, delay }: { children: React.ReactNode; delay: number }) {
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const rotX = useTransform(y, [-0.5, 0.5], [6, -6]);
    const rotY = useTransform(x, [-0.5, 0.5], [-6, 6]);

    const handleMouse = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - rect.left) / rect.width - 0.5);
        y.set((e.clientY - rect.top) / rect.height - 0.5);
    };
    const resetTilt = () => { x.set(0); y.set(0); };

    return (
        <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            style={{ perspective: "600px" }}
            onMouseMove={handleMouse}
            onMouseLeave={resetTilt}
        >
            <motion.div
                style={{ rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d" }}
                transition={{ type: "spring", stiffness: 350, damping: 28 }}
                className="glass rounded-xl p-4 flex flex-col gap-2 cursor-default
                           hover:border-cyber-accent/30 transition-colors duration-200"
            >
                {children}
            </motion.div>
        </motion.div>
    );
}

function ScoreBar({ score, color, weight }: { score: number; color: string; weight?: number }) {
    return (
        <div className="space-y-1">
            <div className="relative h-2 w-full bg-cyber-border/50 rounded-full overflow-hidden">
                {/* Weight indicator (lighter background) */}
                {weight !== undefined && (
                    <div
                        className="absolute inset-y-0 left-0 rounded-full opacity-20"
                        style={{ width: `${weight * 100}%`, backgroundColor: color }}
                    />
                )}
                {/* Actual score bar */}
                <motion.div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}60` }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.round(score * 100)}%` }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
            </div>
            {weight !== undefined && (
                <p className="text-[9px] text-cyber-muted font-mono text-right">
                    weight {(weight * 100).toFixed(0)}%
                </p>
            )}
        </div>
    );
}

export default function EngineCards({ engines, mode, finalScore }: Props) {
    const [showWeights, setShowWeights] = useState(false);

    const cards = [
        {
            key: "whitelist", label: "Whitelist", icon: "🛡",
            score: null, available: true,
            tag: engines.whitelist.hit ? "HIT" : "MISS",
            weight: 1.0,  // bypass weight
            description: engines.whitelist.hit
                ? `Trusted domain: ${engines.whitelist.matched ?? "—"}`
                : "Not in whitelist — engines activated",
        },
        {
            key: "blacklist", label: "Blacklist", icon: "🚫",
            score: engines.blacklist.score ?? 0,
            available: engines.blacklist.available ?? false,
            tag: mode === "offline" ? "OFFLINE" : undefined,
            weight: W_BL,
            description: engines.blacklist.available
                ? `Active threat feed lookup`
                : "Feed unavailable (offline)",
        },
        {
            key: "cnn", label: "Char-CNN", icon: "🧠",
            score: engines.cnn.score ?? 0,
            available: engines.cnn.available ?? false,
            tag: engines.cnn.calibrated ? "CALIBRATED" : undefined,
            weight: W_CNN,
            description: "Deep char-level URL pattern analysis (temperature calibrated)",
        },
        {
            key: "tree", label: "Lexical Tree", icon: "🌲",
            score: engines.tree.score ?? 0,
            available: engines.tree.available ?? false,
            tag: engines.tree.model_type?.toUpperCase(),
            weight: W_TREE,
            description: `Structural feature ensemble (${engines.tree.model_type ?? "LightGBM"})`,
        },
    ];

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {cards.map((card, i) => {
                    const color = card.score !== null && card.available
                        ? scoreColor(card.score)
                        : "#6b7a9e";
                    const tagColor = card.tag === "HIT" ? "#39ff14"
                        : card.tag === "MISS" ? "#6b7a9e"
                            : card.tag === "OFFLINE" ? "#ff8c00"
                                : "#00d4ff";
                    const tagBg = card.tag === "HIT" ? "#39ff1410"
                        : card.tag === "OFFLINE" ? "#ff8c0010"
                            : "#00d4ff08";

                    return (
                        <TiltCard key={card.key} delay={i * 0.07}>
                            {/* Header */}
                            <div className="flex items-center justify-between">
                                <span className="text-lg">{card.icon}</span>
                                {(!card.available && card.key !== "whitelist") ? (
                                    <span className="text-[10px] text-cyber-muted border border-cyber-border rounded px-1.5 py-0.5">N/A</span>
                                ) : card.tag ? (
                                    <span className="text-[10px] font-mono rounded px-1.5 py-0.5 border"
                                        style={{ color: tagColor, borderColor: `${tagColor}40`, backgroundColor: tagBg }}>
                                        {card.tag}
                                    </span>
                                ) : null}
                            </div>

                            <p className="text-xs text-cyber-muted font-medium">{card.label}</p>

                            {/* Score */}
                            {card.score !== null ? (
                                <div className="space-y-1">
                                    <motion.p
                                        className="text-lg font-bold font-mono"
                                        style={{ color: card.available ? color : "#6b7a9e" }}
                                    >
                                        {card.available ? `${(card.score * 100).toFixed(1)}%` : "—"}
                                    </motion.p>
                                    {card.available && (
                                        <ScoreBar
                                            score={card.score}
                                            color={color}
                                            weight={showWeights ? card.weight : undefined}
                                        />
                                    )}
                                </div>
                            ) : (
                                <p className="text-lg font-bold" style={{ color: engines.whitelist.hit ? "#39ff14" : "#6b7a9e" }}>
                                    {engines.whitelist.hit ? "SAFE" : "—"}
                                </p>
                            )}

                            {/* Mini description */}
                            <p className="text-[9px] text-cyber-muted/70 leading-relaxed">{card.description}</p>
                        </TiltCard>
                    );
                })}
            </div>

            {/* Weight toggle */}
            <div className="flex items-center gap-2">
                <button
                    onClick={() => setShowWeights(p => !p)}
                    className="text-[10px] font-mono text-cyber-accent/60 hover:text-cyber-accent transition-colors"
                >
                    {showWeights ? "▲ Hide engine weights" : "▼ Show engine weights"}
                </button>
            </div>

            {/* Engine weight contribution bar */}
            {showWeights && (
                <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="glass rounded-xl p-4"
                >
                    <p className="text-[10px] font-mono text-cyber-muted mb-3 tracking-widest uppercase">
                        Decision Weight Distribution
                    </p>
                    <div className="flex h-4 rounded-full overflow-hidden w-full gap-px">
                        {[
                            { w: W_CNN, label: "CNN", color: "#00d4ff", score: engines.cnn.score ?? 0 },
                            { w: W_TREE, label: "Tree", color: "#39ff14", score: engines.tree.score ?? 0 },
                            { w: W_BL, label: "BL", color: "#ff8c00", score: engines.blacklist.score ?? 0 },
                            { w: W_ENT, label: "Ent", color: "#ffd700", score: 0 },
                            { w: W_STR, label: "Str", color: "#6b7a9e", score: 0 },
                        ].map((seg, i) => (
                            <motion.div
                                key={seg.label}
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ delay: i * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                                style={{
                                    width: `${seg.w * 100}%`,
                                    backgroundColor: `${seg.color}90`,
                                    originX: 0,
                                }}
                                className="relative flex items-center justify-center"
                                title={`${seg.label}: ${(seg.w * 100).toFixed(0)}%`}
                            >
                                <span className="text-[8px] font-bold font-mono text-white/80">{seg.label}</span>
                            </motion.div>
                        ))}
                    </div>
                    <div className="flex justify-between mt-1">
                        {[
                            { label: `CNN ${(W_CNN * 100).toFixed(0)}%`, color: "#00d4ff" },
                            { label: `Tree ${(W_TREE * 100).toFixed(0)}%`, color: "#39ff14" },
                            { label: `BL ${(W_BL * 100).toFixed(0)}%`, color: "#ff8c00" },
                            { label: `Ent ${(W_ENT * 100).toFixed(0)}%`, color: "#ffd700" },
                            { label: `Str ${(W_STR * 100).toFixed(0)}%`, color: "#6b7a9e" },
                        ].map((l) => (
                            <span key={l.label} className="text-[9px] font-mono" style={{ color: l.color }}>
                                {l.label}
                            </span>
                        ))}
                    </div>
                </motion.div>
            )}
        </div>
    );
}
