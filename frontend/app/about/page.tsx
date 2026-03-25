"use client";
import { motion } from "framer-motion";

const TECH_STACK = [
    { icon: "🧠", name: "TensorFlow / PyTorch CNN", desc: "Character-level convolutional neural network with 3 parallel kernel architectures (3,5,7). Temperature-calibrated softmax confidence scoring across 500K+ training samples.", color: "var(--accent2)" },
    { icon: "🌳", name: "LightGBM Tree Ensemble", desc: "Gradient boosted decision tree analyzing 24 structural URL features — Shannon entropy, numeric ratio, subdomain depth, TLD risk scoring, homoglyph detection.", color: "var(--green)" },
    { icon: "⚡", name: "FastAPI Backend", desc: "High-performance async Python API serving model inference, threat feed aggregation, and real-time URL analysis. Sub-200ms response times with automatic model versioning.", color: "var(--yellow)" },
    { icon: "🔗", name: "Web3 Heuristics Engine", desc: "On-chain Ethereum provider interception detecting ERC-20 approval abuse (setApprovalForAll, unlimited permits) and wallet drain patterns.", color: "var(--purple)" },
    { icon: "🛡", name: "APIVoid + OpenPhish Feeds", desc: "Real-time synchronized threat intelligence from industry feeds. 200K+ cached blacklist URLs with hourly refresh cycles for zero-day coverage.", color: "var(--accent)" },
    { icon: "🤖", name: "3D AI Guardian (Three.js)", desc: "On-page low-poly robot companion built with React Three Fiber. Three emotional states with real-time threat-reactive animations and physical blocking overlays.", color: "var(--accent2)" },
];

const cardV = { hidden: { opacity: 0, y: 30 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] } }) };

export default function AboutPage() {
    return (
        <>
            <section className="pt-32 pb-16 px-6 text-center">
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-mono tracking-[4px] text-theme-muted uppercase mb-4">// About RDPS·KAAD</motion.p>
                <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                    className="text-4xl sm:text-5xl lg:text-6xl font-black font-display mb-6">
                    <span className="text-theme-text">The Engineering</span><br />
                    <span className="gradient-text">Behind the Shield</span>
                </motion.h1>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
                    className="text-theme-text-sec max-w-2xl mx-auto text-sm leading-relaxed">
                    Every URL passes through a multi-engine threat fusion pipeline. Deep learning, tree-based ML, real-time blacklists, and Web3 heuristics converge into a single explainable verdict — in under 200 milliseconds.
                </motion.p>
            </section>

            <section className="pb-24 px-6">
                <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {TECH_STACK.map((tech, i) => (
                        <motion.div key={tech.name} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} variants={cardV}
                            whileHover={{ y: -4 }} className="glass group p-6 rounded-theme relative overflow-hidden cursor-default">
                            <div className="absolute inset-0 rounded-theme opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                                style={{ boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tech.color} 30%, transparent), 0 0 20px color-mix(in srgb, ${tech.color} 15%, transparent)` }} />
                            <div className="text-3xl mb-4">{tech.icon}</div>
                            <h3 className="text-base font-bold font-display mb-2" style={{ color: tech.color }}>{tech.name}</h3>
                            <p className="text-sm text-theme-muted leading-relaxed">{tech.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </section>

            <section className="py-24 px-6 border-t border-theme-border">
                <div className="max-w-3xl mx-auto text-center">
                    <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7 }}>
                        <p className="text-xs font-mono tracking-[4px] text-theme-muted uppercase mb-6">// Mission</p>
                        <h2 className="text-3xl sm:text-4xl font-black font-display mb-8 leading-snug">
                            <span className="neon-accent">Zero Data Compromise.</span><br />
                            <span className="text-theme-text">User-First Defense.</span>
                        </h2>
                        <p className="text-theme-text-sec text-sm leading-loose max-w-xl mx-auto">
                            RDPS·KAAD processes URLs entirely server-side with no user data stored beyond anonymized telemetry hashes. Every model inference runs in isolated memory with zero-footprint temp file management.
                        </p>
                        <div className="mt-10 flex flex-wrap gap-3 justify-center">
                            {["Zero Persistence", "Isolated Inference", "Open Architecture", "Explainable AI"].map((tag) => (
                                <span key={tag} className="glass text-[11px] font-mono text-theme-muted tracking-wider px-4 py-2 rounded-full">{tag}</span>
                            ))}
                        </div>
                    </motion.div>
                </div>
            </section>

            <footer className="py-10 px-6 text-center border-t border-theme-border">
                <p className="text-[11px] font-mono text-theme-muted tracking-widest">Architected by KAAD — King Aksharaditya Deolia</p>
            </footer>
        </>
    );
}
