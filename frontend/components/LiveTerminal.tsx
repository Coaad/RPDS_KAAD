"use client";
import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "@/lib/ThemeProvider";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const STEPS = [
    "Extracting lexical heuristics...",
    "Checking blacklist feeds (OpenPhish + KAAD)...",
    "Running character-level CNN inference...",
    "Evaluating structural tree ensemble...",
    "Fusing multi-engine confidence scores...",
];

interface Line {
    id: number;
    text: string;
    type: "system" | "cmd" | "step" | "result-safe" | "result-danger" | "warn" | "info";
}

let _id = 0;

export default function LiveTerminal() {
    const [input, setInput] = useState("");
    const [lines, setLines] = useState<Line[]>([
        { id: ++_id, text: "RDPS·KAAD Threat Intelligence Terminal v2.0", type: "system" },
        { id: ++_id, text: "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━", type: "system" },
        { id: ++_id, text: "Paste a URL and press Enter to begin deep analysis.", type: "info" },
    ]);
    const [scanning, setScanning] = useState(false);
    const [stepIdx, setStepIdx] = useState(-1);
    const scrollRef = useRef<HTMLDivElement>(null);
    const { setRobotState } = useTheme();

    const push = useCallback((text: string, type: Line["type"]) => {
        setLines((p) => [...p, { id: ++_id, text, type }]);
        setTimeout(() => scrollRef.current?.scrollTo({ top: 99999, behavior: "smooth" }), 40);
    }, []);

    const runScan = useCallback(async () => {
        if (!input.trim() || scanning) return;
        const url = input.trim();
        setInput("");
        setScanning(true);
        setRobotState("scanning");
        push(`$ analyze "${url}"`, "cmd");

        // Simulate multi-step loading
        for (let i = 0; i < STEPS.length; i++) {
            setStepIdx(i);
            push(`[${i + 1}/${STEPS.length}] ${STEPS[i]}`, "step");
            await new Promise((r) => setTimeout(r, 500 + Math.random() * 400));
        }
        setStepIdx(-1);

        // Hit the real backend
        try {
            const res = await fetch(`${API_BASE}/api/v1/analyze`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ urls: [url] }),
                signal: AbortSignal.timeout(8000),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const r = data.results?.[0];

            if (r) {
                const isSafe = r.final_verdict === "SAFE";
                push("", "info");
                push("┌─ ANALYSIS COMPLETE ──────────────────────────", "system");
                push(`│ URL:        ${r.url?.slice(0, 55)}`, "info");
                push(`│ Verdict:    ${r.final_verdict}`, isSafe ? "result-safe" : "result-danger");
                push(`│ Risk Score: ${(r.final_score * 100).toFixed(1)}%`, isSafe ? "result-safe" : "result-danger");
                push(`│ Confidence: ${r.confidence_class}`, "info");
                push(`│ Latency:    ${r.analysis_time_ms?.toFixed(0)} ms`, "info");
                if (r.threat_reasoning?.length) {
                    push("│", "info");
                    push("│ Threat Signals:", "system");
                    r.threat_reasoning.slice(0, 3).forEach((t: { factor: string; impact: string }) => {
                        push(`│   ▸ ${t.factor}: ${t.impact}`, "warn");
                    });
                }
                push("└──────────────────────────────────────────────", "system");
                setRobotState(isSafe ? "idle" : "alert");
            }
        } catch {
            push("[!] Backend offline — running local heuristic analysis...", "warn");
            const suspicious = /[@%]|\.ru|\.tk|\.ml|phish|login.*verify|wallet.*connect|metamask.*secure/i.test(url);
            push(`[←] Local Verdict: ${suspicious ? "⚠ SUSPICIOUS — multiple risk signals detected" : "✓ LOW RISK — no obvious threat indicators"}`, suspicious ? "result-danger" : "result-safe");
            setRobotState(suspicious ? "alert" : "idle");
        }

        push("", "info");
        setScanning(false);
        setTimeout(() => setRobotState("idle"), 5000);
    }, [input, scanning, push, setRobotState]);

    const typeColor: Record<Line["type"], string> = {
        system: "text-theme-muted",
        cmd: "text-theme-accent",
        step: "text-theme-text-sec",
        "result-safe": "text-theme-green",
        "result-danger": "text-theme-red",
        warn: "text-theme-yellow",
        info: "text-theme-text-sec",
    };

    return (
        <section id="terminal" className="py-20 px-6">
            <div className="max-w-3xl mx-auto">
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="text-center mb-10"
                >
                    <p className="text-xs font-mono tracking-[4px] text-theme-muted uppercase mb-3">// Live Audit Terminal</p>
                    <h2 className="text-3xl font-bold font-display text-theme-text">
                        Test the <span className="gradient-text">Intelligence</span>
                    </h2>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 }}
                    className="glass-strong rounded-theme overflow-hidden shadow-glass"
                >
                    {/* Chrome bar */}
                    <div className="flex items-center gap-2 px-4 py-3 border-b border-theme-border" style={{ background: "color-mix(in srgb, var(--bg-deep) 80%, transparent)" }}>
                        <div className="w-3 h-3 rounded-full bg-red-500/80" />
                        <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                        <div className="w-3 h-3 rounded-full bg-green-500/80" />
                        <span className="ml-3 text-[10px] font-mono text-theme-muted tracking-wider">kaad-terminal — threat.intelligence v2</span>
                    </div>

                    {/* Output */}
                    <div ref={scrollRef} className="h-80 overflow-y-auto px-5 py-4 font-mono text-xs leading-7">
                        {lines.map((line) => (
                            <motion.div
                                key={line.id}
                                initial={{ opacity: 0, x: -6 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.12 }}
                                className={typeColor[line.type]}
                            >
                                {line.text || "\u00A0"}
                            </motion.div>
                        ))}

                        {/* Multi-step progress */}
                        {scanning && stepIdx >= 0 && (
                            <div className="mt-2 mb-1">
                                <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                                    <motion.div
                                        className="h-full rounded-full"
                                        style={{ background: "var(--accent)" }}
                                        animate={{ width: `${((stepIdx + 1) / STEPS.length) * 100}%` }}
                                        transition={{ duration: 0.4 }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Input */}
                    <div className="flex items-center gap-2 px-5 py-3 border-t border-theme-border" style={{ background: "color-mix(in srgb, var(--bg-deep) 50%, transparent)" }}>
                        <span className="text-theme-accent font-mono text-xs">❯</span>
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && runScan()}
                            placeholder="Paste URL to deep-scan..."
                            disabled={scanning}
                            className="flex-1 bg-transparent border-none outline-none text-theme-text font-mono text-xs placeholder:text-theme-muted disabled:opacity-50"
                        />
                        <button onClick={runScan} disabled={scanning || !input.trim()} className="btn-primary text-[10px] py-1.5 px-4 disabled:opacity-30">
                            {scanning ? "Scanning..." : "Scan"}
                        </button>
                    </div>
                </motion.div>
            </div>
        </section>
    );
}
