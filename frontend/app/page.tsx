"use client";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import FeatureCards from "@/components/FeatureCards";
import LiveTerminal from "@/components/LiveTerminal";

const ParticleField = dynamic(() => import("@/components/ParticleField"), { ssr: false });

export default function LandingPage() {
    return (
        <>
            {/* ═══ HERO ═══════════════════════════════════════════════════ */}
            <section className="relative min-h-[94vh] flex flex-col items-center justify-center px-6 overflow-hidden">
                <ParticleField />

                <div className="relative z-10 text-center max-w-4xl">
                    {/* Badge */}
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="inline-flex items-center gap-2 glass rounded-full px-4 py-1.5 mb-8"
                    >
                        <span className="w-2 h-2 rounded-full bg-theme-green animate-pulse" />
                        <span className="text-[11px] font-mono text-theme-muted tracking-wider">
                            v2.0 · KAAD Intelligence Core Online
                        </span>
                    </motion.div>

                    {/* Headline */}
                    <motion.h1
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.35, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                        className="text-5xl sm:text-6xl lg:text-7xl font-black font-display leading-[1.05] mb-6"
                    >
                        <span className="text-theme-text">Security that</span>
                        <br />
                        <span className="gradient-text">never sleeps.</span>
                    </motion.h1>

                    {/* Subtitle */}
                    <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.55 }}
                        className="text-base sm:text-lg text-theme-text-sec max-w-2xl mx-auto mb-10 leading-relaxed"
                    >
                        Zero-day Web3 phishing detection powered by deep learning, on-chain signature
                        analysis, and a 3D AI Guardian that watches over every transaction.
                        <span className="block mt-2 text-sm text-theme-muted">
                            Engineered by KAAD for the decentralized era.
                        </span>
                    </motion.p>

                    {/* CTA */}
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.7 }}
                        className="flex flex-col sm:flex-row items-center justify-center gap-4"
                    >
                        <a href="#terminal" className="btn-primary text-sm">⚡ Try Live Scanner</a>
                        <a href="/about" className="btn-secondary text-sm">🔬 Explore Architecture</a>
                    </motion.div>
                </div>

                {/* Scroll indicator */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.4 }}
                    transition={{ delay: 1.5 }}
                    className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
                >
                    <span className="text-[10px] font-mono text-theme-muted tracking-[3px]">SCROLL</span>
                    <motion.div animate={{ y: [0, 6, 0] }} transition={{ duration: 1.5, repeat: Infinity }}
                        className="w-[1px] h-6 bg-gradient-to-b from-theme-accent to-transparent" />
                </motion.div>
            </section>

            {/* ═══ FEATURES ════════════════════════════════════════════ */}
            <FeatureCards />

            {/* ═══ LIVE TERMINAL ════════════════════════════════════════ */}
            <LiveTerminal />

            {/* ═══ STATS ═══════════════════════════════════════════════ */}
            <section className="py-16 px-6 border-y border-theme-border">
                <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                    {[
                        { value: "500K+", label: "URLs Trained" },
                        { value: "<200ms", label: "Analysis Time" },
                        { value: "4", label: "Detection Engines" },
                        { value: "99.2%", label: "Accuracy Rate" },
                    ].map((stat) => (
                        <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                            <div className="text-2xl sm:text-3xl font-black font-display neon-accent mb-1">{stat.value}</div>
                            <div className="text-xs text-theme-muted font-mono tracking-wider uppercase">{stat.label}</div>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* ═══ FOOTER ══════════════════════════════════════════════ */}
            <footer className="py-12 px-6 text-center">
                <p className="text-[11px] font-mono text-theme-muted tracking-widest">
                    RDPS · KAAD Cyber Intelligence Core · Model KAAD-2.0
                </p>
                <p className="text-[10px] font-mono text-theme-muted/50 mt-1">Architected by KAAD — King Aksharaditya Deolia</p>
            </footer>
        </>
    );
}
