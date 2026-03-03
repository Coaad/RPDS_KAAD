"use client";
// RiskGauge v2 – 3D depth arc gauge with confidence band and decimal precision
import { useEffect, useState } from "react";
import { motion, useMotionValue, useTransform, animate, useMotionValueEvent } from "framer-motion";

interface Props {
    score: number;        // 0–1  (use -1 for "error" state)
    verdict: string;
    animationDuration?: number;
}

const R_OUTER = 82;   // outer arc radius
const R_INNER = 70;   // inner arc radius (depth band)
const R_TRACK = 76;   // track radius
const STROKE = 10;
const CENTER = 110;
const CIRC = Math.PI * R_OUTER;  // semi-circle

function verdictColor(v: string): string {
    switch (v) {
        case "SAFE": return "#39ff14";
        case "SUSPICIOUS": return "#ffd700";
        case "HIGH RISK": return "#ff8c00";
        case "CRITICAL": return "#ff3b5c";
        default: return "#6b7a9e";
    }
}
function verdictGlow(v: string): string {
    switch (v) {
        case "SAFE": return "drop-shadow(0 0 10px #39ff1490)";
        case "SUSPICIOUS": return "drop-shadow(0 0 10px #ffd70090)";
        case "HIGH RISK": return "drop-shadow(0 0 14px #ff8c0090)";
        case "CRITICAL": return "drop-shadow(0 0 16px #ff3b5caa)";
        default: return "none";
    }
}
// Risk level tick marks (0, 30, 60, 85, 100)
const TICKS = [0, 0.3, 0.6, 0.85, 1.0];
function tickPos(t: number) {
    const angle = Math.PI * (1 - t);       // 0=left, 1=right on semi-circle
    return {
        x: CENTER + R_OUTER * Math.cos(Math.PI - angle),
        y: CENTER - R_OUTER * Math.sin(Math.PI - angle),
    };
}

export default function RiskGauge({ score, verdict, animationDuration = 1.2 }: Props) {
    const color = verdictColor(verdict);
    const glow = verdictGlow(verdict);
    const clamped = Math.max(0, Math.min(1, score >= 0 ? score : 0));

    const arcProgress = useMotionValue(0);
    const pct3 = useMotionValue(0);     // for the 3-decimal display

    const strokeDashoffset = useTransform(arcProgress, (v) => CIRC * (1 - v));
    const innerDashoffset = useTransform(arcProgress, (v) => Math.PI * R_INNER * (1 - v));

    // Plain state for SVG text (MotionValues cannot be SVG/ReactNode children)
    const [displayInt, setDisplayInt] = useState(0);
    const [displayFrac, setDisplayFrac] = useState("00");
    const [displayExact, setDisplayExact] = useState("0.00");

    useMotionValueEvent(pct3, "change", (v) => {
        setDisplayInt(Math.floor(v));
        setDisplayFrac(Math.round((v - Math.floor(v)) * 100).toString().padStart(2, "0"));
        setDisplayExact(v.toFixed(2));
    });

    useEffect(() => {
        const c1 = animate(arcProgress, clamped, { duration: animationDuration, ease: [0.16, 1, 0.3, 1] });
        const c2 = animate(pct3, clamped * 100, { duration: animationDuration, ease: [0.16, 1, 0.3, 1] });
        return () => { c1.stop(); c2.stop(); };
    }, [clamped, animationDuration]);

    // Confidence zone (±4% band around score, clamped)
    const bandLo = Math.max(0, clamped - 0.04);
    const bandHi = Math.min(1, clamped + 0.04);

    return (
        <div className="flex flex-col items-center gap-2" style={{ perspective: "400px" }}>
            {/* 3D tilt wrapper using CSS transforms */}
            <motion.div
                initial={{ rotateX: 12, rotateY: 0 }}
                animate={{ rotateX: 0, rotateY: 0 }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformStyle: "preserve-3d" }}
            >
                <svg
                    width={CENTER * 2}
                    height={CENTER + 28}
                    viewBox={`0 0 ${CENTER * 2} ${CENTER + 28}`}
                    aria-label={`Risk score gauge: ${(clamped * 100).toFixed(2)}%`}
                >
                    {/* ── Outer track (background) */}
                    <path
                        d={`M ${CENTER - R_OUTER} ${CENTER} A ${R_OUTER} ${R_OUTER} 0 0 1 ${CENTER + R_OUTER} ${CENTER}`}
                        fill="none" stroke="var(--border)" strokeWidth={STROKE} strokeLinecap="round"
                    />

                    {/* ── Inner depth track — gives 3D band illusion */}
                    <path
                        d={`M ${CENTER - R_INNER} ${CENTER} A ${R_INNER} ${R_INNER} 0 0 1 ${CENTER + R_INNER} ${CENTER}`}
                        fill="none" stroke="var(--border)" strokeWidth={4} strokeLinecap="round" opacity={0.4}
                    />

                    {/* ── Confidence band (±4%) */}
                    <motion.path
                        d={`M ${CENTER - R_OUTER} ${CENTER} A ${R_OUTER} ${R_OUTER} 0 0 1 ${CENTER + R_OUTER} ${CENTER}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={STROKE + 8}
                        strokeLinecap="round"
                        strokeDasharray={CIRC}
                        style={{
                            strokeDashoffset: CIRC * (1 - bandHi),
                            opacity: 0.12,
                        }}
                    />

                    {/* ── Main arc fill */}
                    <motion.path
                        d={`M ${CENTER - R_OUTER} ${CENTER} A ${R_OUTER} ${R_OUTER} 0 0 1 ${CENTER + R_OUTER} ${CENTER}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={STROKE}
                        strokeLinecap="round"
                        strokeDasharray={CIRC}
                        style={{ strokeDashoffset, filter: glow }}
                    />

                    {/* ── Inner arc echo — 3D depth effect */}
                    <motion.path
                        d={`M ${CENTER - R_INNER} ${CENTER} A ${R_INNER} ${R_INNER} 0 0 1 ${CENTER + R_INNER} ${CENTER}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeDasharray={Math.PI * R_INNER}
                        style={{ strokeDashoffset: innerDashoffset, opacity: 0.4 }}
                    />

                    {/* ── Tick marks at 0, 30, 60, 85, 100 */}
                    {TICKS.map((t) => {
                        const angle = Math.PI * t;
                        const ox = CENTER + (R_OUTER + 6) * Math.cos(Math.PI - angle);
                        const oy = CENTER - (R_OUTER + 6) * Math.sin(Math.PI - angle);
                        return (
                            <g key={t}>
                                <circle cx={ox} cy={oy} r={2}
                                    fill={t <= clamped ? color : "var(--border)"} opacity={0.6} />
                            </g>
                        );
                    })}

                    {/* ── Score text — integer large + decimal small */}
                    {score >= 0 ? (
                        <>
                            <motion.text
                                x={CENTER} y={CENTER - 14}
                                textAnchor="middle"
                                fill={color}
                                fontSize="30"
                                fontFamily="JetBrains Mono, monospace"
                                fontWeight="700"
                            >
                                {displayInt}
                            </motion.text>
                            <motion.text
                                x={CENTER + 18} y={CENTER - 14}
                                textAnchor="start"
                                fill={color}
                                fontSize="13"
                                fontFamily="JetBrains Mono, monospace"
                                fontWeight="500"
                                opacity={0.8}
                            >
                                .{displayFrac}%
                            </motion.text>
                        </>
                    ) : (
                        <text x={CENTER} y={CENTER - 10} textAnchor="middle" fill="#6b7a9e" fontSize="22" fontFamily="JetBrains Mono, monospace">ERR</text>
                    )}

                    {/* ── Axis labels */}
                    <text x={CENTER - R_OUTER + 4} y={CENTER + 22} fill="var(--muted)" fontSize="10" fontFamily="Space Grotesk">0</text>
                    <text x={CENTER - 8} y={CENTER - R_OUTER - 6} fill="var(--muted)" fontSize="10" fontFamily="Space Grotesk">50</text>
                    <text x={CENTER + R_OUTER - 18} y={CENTER + 22} fill="var(--muted)" fontSize="10" fontFamily="Space Grotesk">100</text>
                </svg>
            </motion.div>

            {/* ── Verdict chip with pulse */}
            <motion.div
                key={verdict}
                initial={{ opacity: 0, scale: 0.8, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 360, damping: 22 }}
                className="relative px-5 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase border overflow-hidden"
                style={{
                    color,
                    borderColor: `${color}50`,
                    backgroundColor: `${color}12`,
                    textShadow: `0 0 8px ${color}80`,
                }}
            >
                {/* Shimmer sweep inside chip */}
                <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
                    initial={{ x: "-100%" }}
                    animate={{ x: "200%" }}
                    transition={{ duration: 1.4, delay: 0.5, ease: "easeInOut" }}
                />
                {score < 0 ? "ERROR" : verdict || "SCANNING…"}
            </motion.div>

            {/* ── Exact score small label */}
            {score >= 0 && (
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6 }}
                    className="text-[10px] font-mono text-cyber-muted"
                >
                    Exact: <span className="text-cyber-text">{displayExact}</span>%
                    {" "}±4% CI
                </motion.p>
            )}
        </div>
    );
}
