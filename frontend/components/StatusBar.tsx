"use client";
// StatusBar – Online/Offline indicator + KAAD branding
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getHealth, type HealthStatus } from "@/lib/api";

export default function StatusBar() {
    const [health, setHealth] = useState<HealthStatus | null>(null);
    const [offline, setOffline] = useState(false);

    useEffect(() => {
        const ctrl = new AbortController();
        const check = async () => {
            try {
                const h = await getHealth(ctrl.signal);
                setHealth(h);
                setOffline(false);
            } catch {
                setOffline(true);
            }
        };
        check();
        const id = setInterval(check, 30_000);
        return () => { clearInterval(id); ctrl.abort(); };
    }, []);

    const online = health?.online ?? false;

    return (
        <header className="glass sticky top-0 z-50 flex items-center justify-between px-6 py-3 border-b border-cyber-border">
            {/* Brand */}
            <div className="flex items-center gap-3">
                <div className="relative w-8 h-8">
                    <div className="absolute inset-0 rounded-full bg-cyber-accent/20 animate-ping-slow" />
                    <div className="relative w-8 h-8 rounded-full border border-cyber-accent flex items-center justify-center">
                        <span className="text-cyber-accent font-bold text-xs">K</span>
                    </div>
                </div>
                <div>
                    <p className="text-xs text-cyber-muted font-mono tracking-widest uppercase">KAAD Cyber Intelligence</p>
                    <h1 className="text-sm font-bold neon-accent tracking-wide">RPDS · Mini Brain #1</h1>
                </div>
            </div>

            {/* Right side */}
            <div className="flex items-center gap-4">
                {health && (
                    <div className="hidden sm:flex items-center gap-2 text-xs text-cyber-muted font-mono">
                        <span>v{health.model_version}</span>
                    </div>
                )}

                {/* Online/Offline pill */}
                <AnimatePresence mode="wait">
                    {offline ? (
                        <motion.div
                            key="offline"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="flex items-center gap-1.5 bg-cyber-red/10 border border-cyber-red/40 text-cyber-red px-3 py-1 rounded-full text-xs font-semibold"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-cyber-red animate-pulse" />
                            OFFLINE
                        </motion.div>
                    ) : online ? (
                        <motion.div
                            key="online"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="flex items-center gap-1.5 bg-cyber-green/10 border border-cyber-green/40 text-cyber-green px-3 py-1 rounded-full text-xs font-semibold"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-cyber-green animate-pulse" />
                            ONLINE
                        </motion.div>
                    ) : (
                        <motion.div
                            key="connecting"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex items-center gap-1.5 bg-cyber-yellow/10 border border-cyber-yellow/40 text-cyber-yellow px-3 py-1 rounded-full text-xs font-semibold"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-cyber-yellow animate-pulse" />
                            CONNECTING
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </header>
    );
}
