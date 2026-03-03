"use client";
// SystemLog – State-driven AI log panel with typewriter-style entries
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

export interface LogEntry {
    id: string;
    time: string;
    level: "info" | "warn" | "critical" | "safe" | "system";
    message: string;
}

interface Props {
    entries: LogEntry[];
}

const levelStyles: Record<LogEntry["level"], { color: string; prefix: string }> = {
    system: { color: "#00d4ff", prefix: "SYS " },
    info: { color: "#6b7a9e", prefix: "INF " },
    safe: { color: "#39ff14", prefix: "OK  " },
    warn: { color: "#ffd700", prefix: "WRN " },
    critical: { color: "#ff3b5c", prefix: "CRT " },
};

export default function SystemLog({ entries }: Props) {
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [entries]);

    return (
        <div className="glass rounded-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-cyber-border">
                <span className="w-2 h-2 rounded-full bg-cyber-green animate-pulse" />
                <span className="text-xs font-mono text-cyber-muted tracking-widest uppercase">
                    KAAD Core · System Log
                </span>
            </div>

            {/* Log entries */}
            <div className="h-52 overflow-y-auto px-4 py-3 flex flex-col gap-1 font-mono text-[11px]">
                <AnimatePresence initial={false}>
                    {entries.map((entry) => {
                        const style = levelStyles[entry.level];
                        return (
                            <motion.div
                                key={entry.id}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2 }}
                                className="flex gap-2 items-start leading-snug"
                            >
                                <span className="text-cyber-muted shrink-0 select-none">{entry.time}</span>
                                <span
                                    className="shrink-0 font-bold select-none"
                                    style={{ color: style.color }}
                                >
                                    {style.prefix}
                                </span>
                                <span style={{ color: style.color === "#6b7a9e" ? "#9aa3b8" : style.color }}>
                                    {entry.message}
                                </span>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
                <div ref={bottomRef} />
            </div>
        </div>
    );
}
