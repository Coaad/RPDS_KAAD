"use client";
// ScanInput – Multi-URL input area with scan / cancel button
// v2: URL limit toast popup when user exceeds maxUrls
import { useRef, useState, KeyboardEvent, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
    onScan: (urls: string[]) => void;
    onCancel: () => void;
    loading: boolean;
    maxUrls?: number;
}

export default function ScanInput({ onScan, onCancel, loading, maxUrls = 10 }: Props) {
    const [value, setValue] = useState("");
    const [showLimitToast, setShowLimitToast] = useState(false);
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const textRef = useRef<HTMLTextAreaElement>(null);

    const getLines = (text: string) =>
        text.split("\n").map((l) => l.trim()).filter(Boolean);

    const lineCount = getLines(value).length;
    const overLimit = lineCount > maxUrls;

    // Show toast when user goes over limit
    const showToast = useCallback(() => {
        setShowLimitToast(true);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setShowLimitToast(false), 3500);
    }, []);

    const handleChange = (newVal: string) => {
        setValue(newVal);
        const count = getLines(newVal).length;
        if (count > maxUrls) showToast();
    };

    const handleScan = () => {
        const lines = getLines(value);
        if (!lines.length || loading) return;
        if (lines.length > maxUrls) {
            showToast();
            return;
        }
        onScan(lines);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            handleScan();
        }
    };

    // Cleanup on unmount
    useEffect(() => () => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    }, []);

    // Counter colour: normal → yellow when close → red over limit
    const counterColor =
        overLimit ? "text-red-400 font-bold" :
            lineCount >= maxUrls ? "text-yellow-400" :
                "text-cyber-muted";

    return (
        <>
            {/* ── Limit Toast Popup ─────────────────────────────────────── */}
            <AnimatePresence>
                {showLimitToast && (
                    <motion.div
                        key="limit-toast"
                        initial={{ opacity: 0, y: -24, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -16, scale: 0.95 }}
                        transition={{ type: "spring", stiffness: 400, damping: 28 }}
                        className="fixed top-5 left-1/2 -translate-x-1/2 z-50
                                   flex items-center gap-3
                                   px-5 py-3 rounded-2xl
                                   bg-red-500/10 border border-red-500/50
                                   backdrop-blur-xl shadow-[0_0_30px_rgba(255,59,92,0.3)]
                                   pointer-events-none select-none"
                        role="alert"
                        aria-live="assertive"
                    >
                        <span className="text-red-400 text-lg">⚠️</span>
                        <div>
                            <p className="text-red-300 font-semibold text-sm tracking-wide">
                                Limit Reached — {maxUrls} URLs Maximum
                            </p>
                            <p className="text-red-400/70 text-xs mt-0.5">
                                You entered {lineCount} URLs. Only the first {maxUrls} will be scanned.
                            </p>
                        </div>
                        {/* Countdown bar */}
                        <motion.div
                            className="absolute bottom-0 left-0 h-[2px] rounded-b-2xl bg-red-500/60"
                            initial={{ width: "100%" }}
                            animate={{ width: "0%" }}
                            transition={{ duration: 3.5, ease: "linear" }}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Main Scan Input Panel ─────────────────────────────────── */}
            <div className="glass rounded-2xl p-5 flex flex-col gap-4 shadow-card">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-cyber-accent font-semibold text-sm tracking-wide">Threat Scanner</p>
                        <p className="text-cyber-muted text-xs mt-0.5">
                            Enter up to {maxUrls} URLs — one per line · Ctrl+Enter to scan
                        </p>
                    </div>
                    {lineCount > 0 && (
                        <span className={`text-xs font-mono transition-colors duration-200 ${counterColor}`}>
                            {lineCount}/{maxUrls}
                        </span>
                    )}
                </div>

                {/* Textarea */}
                <div className="relative">
                    <textarea
                        ref={textRef}
                        id="url-input"
                        value={value}
                        onChange={(e) => handleChange(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={loading}
                        rows={5}
                        placeholder={`https://example.com\nhttps://suspicious-login-paypal.tk\nhttps://secure-banking-update.xyz`}
                        className={`w-full bg-cyber-bg/60 border rounded-xl px-4 py-3
                         text-cyber-text font-mono text-sm resize-none outline-none
                         placeholder:text-cyber-muted/40
                         focus:ring-1 transition-all duration-200 disabled:opacity-40
                         ${overLimit
                                ? "border-red-500/60 focus:border-red-500/80 focus:ring-red-500/20"
                                : "border-cyber-border focus:border-cyber-accent/60 focus:ring-cyber-accent/20"
                            }`}
                    />

                    {/* Over-limit shimmer overlay */}
                    <AnimatePresence>
                        {overLimit && !loading && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 rounded-xl pointer-events-none
                                           border border-red-500/30 bg-red-500/5"
                            />
                        )}
                    </AnimatePresence>

                    {/* Scanning progress line */}
                    {loading && (
                        <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
                            <motion.div
                                className="absolute left-0 right-0 h-px bg-cyber-accent/60"
                                initial={{ top: "0%" }}
                                animate={{ top: ["0%", "100%", "0%"] }}
                                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                            />
                        </div>
                    )}
                </div>

                {/* Over-limit inline warning */}
                <AnimatePresence>
                    {overLimit && (
                        <motion.p
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="text-red-400/80 text-xs font-mono -mt-2"
                        >
                            ⚠ {lineCount - maxUrls} URL{lineCount - maxUrls > 1 ? "s" : ""} over limit — only first {maxUrls} will be scanned.
                        </motion.p>
                    )}
                </AnimatePresence>

                {/* Actions */}
                <div className="flex items-center gap-3">
                    <motion.button
                        id="scan-btn"
                        whileTap={{ scale: 0.97 }}
                        onClick={handleScan}
                        disabled={loading || !value.trim()}
                        className="btn-scan flex-1 py-3 rounded-xl text-sm"
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <motion.span
                                    className="inline-block w-3 h-3 rounded-full border-2 border-cyber-accent border-t-transparent"
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                                />
                                SCANNING…
                            </span>
                        ) : (
                            `▶ SCAN URL${overLimit ? `S (first ${maxUrls})` : "(S)"}`
                        )}
                    </motion.button>

                    {loading && (
                        <motion.button
                            initial={{ opacity: 0, x: 8 }}
                            animate={{ opacity: 1, x: 0 }}
                            onClick={onCancel}
                            className="px-4 py-3 rounded-xl text-xs font-semibold tracking-widest uppercase
                           text-cyber-muted border border-cyber-border hover:border-cyber-red/50
                           hover:text-cyber-red transition-all duration-150"
                        >
                            Cancel
                        </motion.button>
                    )}

                    <button
                        onClick={() => { setValue(""); setShowLimitToast(false); }}
                        disabled={loading || !value.trim()}
                        className="px-4 py-3 rounded-xl text-xs font-semibold text-cyber-muted
                         border border-cyber-border hover:border-cyber-border/80
                         transition-all duration-150 disabled:opacity-30"
                    >
                        Clear
                    </button>
                </div>
            </div>
        </>
    );
}
