"use client";
import { useCallback, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import StatusBar from "@/components/StatusBar";
import ScanInput from "@/components/ScanInput";
import SystemLog, { type LogEntry } from "@/components/SystemLog";
import ResultCard from "@/components/ResultCard";
import { analyzeUrls, type AnalysisResult } from "@/lib/api";

let _logId = 0;
const mkLog = (level: LogEntry["level"], message: string): LogEntry => ({
    id: String(++_logId),
    time: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    level,
    message,
});

export default function HomePage() {
    const [results, setResults] = useState<AnalysisResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [theme, setTheme] = useState<"dark" | "light">("dark");
    const [logs, setLogs] = useState<LogEntry[]>([
        mkLog("system", "RPDS KAAD Core initialised — ready to scan."),
        mkLog("info", "Engines: Whitelist · Blacklist · CNN · Tree"),
        mkLog("info", "Enter URLs above and press SCAN."),
    ]);
    const abortRef = useRef<AbortController | null>(null);

    const toggleTheme = () => setTheme((t) => t === "dark" ? "light" : "dark");

    const addLog = useCallback((level: LogEntry["level"], msg: string) => {
        setLogs((prev) => [...prev.slice(-199), mkLog(level, msg)]);
    }, []);

    const handleScan = useCallback(async (urls: string[]) => {
        if (loading) return;
        abortRef.current = new AbortController();
        setLoading(true);
        setResults([]);
        addLog("system", `Scanning ${urls.length} URL${urls.length > 1 ? "s" : ""}…`);
        addLog("info", "Initialising threat vector fusion…");

        try {
            const res = await analyzeUrls(urls, abortRef.current.signal);

            res.results.forEach((r) => {
                const v = r.final_verdict;
                if (v === "SAFE") addLog("safe", `SAFE     · ${r.url.slice(0, 60)}`);
                else if (v === "SUSPICIOUS") addLog("warn", `SUSPICIOUS · ${r.url.slice(0, 60)}`);
                else if (v === "HIGH RISK") addLog("warn", `HIGH RISK  · ${r.url.slice(0, 60)}`);
                else if (v === "CRITICAL") addLog("critical", `CRITICAL ⚠ · ${r.url.slice(0, 60)}`);
                else addLog("warn", `ERROR    · ${r.url.slice(0, 60)}: ${r.threat_reasoning[0]?.impact}`);
            });

            addLog("system", `Analysis complete — ${res.results.length} result(s) in ${res.request_time_ms.toFixed(1)} ms.`);
            setResults(res.results);
        } catch (err: any) {
            if (err?.name === "AbortError") {
                addLog("info", "Scan cancelled by user.");
            } else {
                addLog("critical", `Error: ${err?.message ?? "Could not reach backend."}`);
            }
        } finally {
            setLoading(false);
            abortRef.current = null;
        }
    }, [loading, addLog]);

    const handleCancel = useCallback(() => {
        abortRef.current?.abort();
        addLog("info", "Cancelling scan…");
    }, [addLog]);

    return (
        <div className="flex flex-col min-h-screen" data-theme={theme}>
            {/* Nav */}
            <StatusBar />

            {/* Hero */}
            <div className="relative overflow-hidden px-4 pt-14 pb-8 flex flex-col items-center text-center">
                {/* Background glow */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[200px] bg-cyber-accent/5 blur-[80px] rounded-full pointer-events-none" />
                {/* Theme toggle */}
                <motion.button
                    id="theme-toggle"
                    onClick={toggleTheme}
                    whileTap={{ scale: 0.92 }}
                    title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    className="absolute top-4 right-4 w-10 h-10 rounded-full
                               flex items-center justify-center text-lg
                               bg-cyber-surface/60 border border-cyber-border
                               hover:border-cyber-accent/60 hover:ring-2 hover:ring-cyber-accent/20
                               transition-all duration-200 backdrop-blur-sm z-10"
                >
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                            key={theme}
                            initial={{ rotate: -30, opacity: 0, scale: 0.7 }}
                            animate={{ rotate: 0, opacity: 1, scale: 1 }}
                            exit={{ rotate: 30, opacity: 0, scale: 0.7 }}
                            transition={{ duration: 0.18 }}
                        >
                            {theme === "dark" ? "☀️" : "🌙"}
                        </motion.span>
                    </AnimatePresence>
                </motion.button>

                {/* ── 3D Floating Orb ─────────────────────────────────────────── */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                    className="relative w-24 h-24 mb-4"
                    style={{ perspective: "400px" }}
                >
                    {/* Outer orbit ring */}
                    <motion.div
                        className="absolute inset-0 rounded-full border border-cyber-accent/20"
                        animate={{ rotateY: 360 }}
                        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                        style={{ transformStyle: "preserve-3d" }}
                    />
                    {/* Inner tilted orbit ring */}
                    <motion.div
                        className="absolute inset-2 rounded-full border border-cyber-accent/30"
                        animate={{ rotateX: 360 }}
                        transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
                        style={{ transformStyle: "preserve-3d" }}
                    />
                    {/* Core orb */}
                    <motion.div
                        className="absolute inset-4 rounded-full"
                        style={{
                            background: "radial-gradient(circle at 35% 35%, #00d4ff60, #00d4ff10 60%, transparent)",
                            boxShadow: "0 0 30px #00d4ff40, inset 0 0 20px #00d4ff20",
                        }}
                        animate={{ rotateY: [0, 360] }}
                        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                    />
                    {/* Pulsing outer glow */}
                    <motion.div
                        className="absolute -inset-2 rounded-full pointer-events-none"
                        style={{ background: "radial-gradient(circle, #00d4ff08, transparent 70%)" }}
                        animate={{ scale: [1, 1.3, 1], opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                    />
                    {/* Orbiting dot */}
                    <motion.div
                        className="absolute w-2 h-2 rounded-full bg-cyber-accent"
                        style={{
                            top: "50%", left: "50%",
                            marginTop: "-4px", marginLeft: "-4px",
                            boxShadow: "0 0 8px #00d4ff",
                        }}
                        animate={{ rotate: 360 }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        // orbit: translate to edge of orb
                        transformTemplate={({ rotate }) =>
                            `rotate(${rotate}) translateX(40px) rotate(-${rotate})`
                        }
                    />
                </motion.div>

                <motion.h2
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="text-3xl sm:text-4xl font-bold neon-accent mb-2"
                >
                    Real-Time Threat Scanner
                </motion.h2>
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="text-cyber-muted text-sm max-w-lg"
                >
                    Adaptive AI fusion of Char-CNN, Lexical Tree, Blacklist, and Structural
                    signals — explainable verdicts in milliseconds.
                </motion.p>
            </div>

            {/* Main content */}
            <main className="flex-1 w-full max-w-5xl mx-auto px-4 pb-16 flex flex-col gap-6">
                {/* Scan input + log side by side on large screens */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <ScanInput
                        onScan={handleScan}
                        onCancel={handleCancel}
                        loading={loading}
                    />
                    <SystemLog entries={logs} />
                </div>

                {/* Results */}
                <AnimatePresence mode="popLayout">
                    {loading && results.length === 0 && (
                        <motion.div
                            key="spinner"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex flex-col items-center gap-4 py-12"
                        >
                            <motion.div
                                className="w-10 h-10 rounded-full border-2 border-cyber-accent border-t-transparent"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                            />
                            <p className="text-cyber-muted text-sm font-mono tracking-widest animate-pulse">
                                ANALYSING THREAT VECTORS…
                            </p>
                        </motion.div>
                    )}

                    {results.length > 0 && (
                        <motion.div key="results" className="flex flex-col gap-5">
                            <div className="flex items-center gap-3">
                                <div className="h-px flex-1 bg-cyber-border" />
                                <p className="text-[11px] font-mono text-cyber-muted tracking-widest uppercase">
                                    {results.length} Result{results.length > 1 ? "s" : ""}
                                </p>
                                <div className="h-px flex-1 bg-cyber-border" />
                            </div>
                            {results.map((r, i) => (
                                <ResultCard key={`${r.url}-${i}`} result={r} index={i} />
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* Footer */}
            <footer className="border-t border-cyber-border/50 py-6 px-4 text-center">
                <p className="text-[11px] font-mono text-cyber-muted/50 tracking-widest">
                    RPDS · KAAD Cyber Intelligence Core · Model KAAD-1.1.0
                </p>
                <p className="text-[10px] font-mono text-cyber-muted/30 mt-1">
                    Architected by KAAD
                </p>
            </footer>
        </div >
    );
}
