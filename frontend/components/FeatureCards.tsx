"use client";
import { motion } from "framer-motion";

const FEATURES = [
    { icon: "🛡", title: "Hybrid Blacklist Engine", desc: "Real-time threat feeds from OpenPhish and curated intel sources. 200K+ URL cache with hourly auto-refresh for zero-day coverage.", color: "var(--accent)" },
    { icon: "🧠", title: "Character-Level Deep CNN", desc: "Custom convolutional neural network with three parallel kernel architectures (3, 5, 7). Temperature-calibrated confidence scoring across 500K+ URL samples.", color: "var(--accent2)" },
    { icon: "⛓️", title: "On-Chain Signature Analysis", desc: "Intercepts Ethereum provider calls. Detects dangerous approval signatures and drain attack patterns before wallet confirmation.", color: "var(--purple)" },
    { icon: "🌳", title: "Lexical Tree Ensemble", desc: "LightGBM gradient boosted ensemble analyzing 24 structural URL features — entropy, numeric ratio, TLD risk scoring, homoglyph detection.", color: "var(--green)" },
    { icon: "🔍", title: "Micro-Detail Engine", desc: "DOM-level event analysis: form submissions, password focus, suspicious button clicks. Shannon entropy + Levenshtein distance typosquatting detection.", color: "var(--yellow)" },
    { icon: "🤖", title: "3D AI Guardian", desc: "Sentient on-page robot companion that physically reacts to threats. Transitions from Guardian through Scanning to Crisis intervention.", color: "var(--accent)" },
];

const cardV = {
    hidden: { opacity: 0, y: 40 },
    visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.6, ease: [0.16, 1, 0.3, 1] } }),
};

export default function FeatureCards() {
    return (
        <section className="py-24 px-6">
            <div className="max-w-6xl mx-auto">
                <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
                    <p className="text-xs font-mono tracking-[4px] text-theme-muted uppercase mb-3">// Defense Architecture</p>
                    <h2 className="text-3xl sm:text-4xl font-bold font-display text-theme-text mb-4">
                        Six Layers of <span className="gradient-text">Intelligence</span>
                    </h2>
                    <p className="text-theme-text-sec max-w-lg mx-auto text-sm leading-relaxed">
                        Every URL passes through a multi-engine fusion pipeline producing explainable verdicts in under 200ms.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {FEATURES.map((f, i) => (
                        <motion.div
                            key={f.title}
                            custom={i}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true, margin: "-50px" }}
                            variants={cardV}
                            whileHover={{ y: -4, transition: { duration: 0.2 } }}
                            className="glass group cursor-default p-6 rounded-theme relative overflow-hidden"
                        >
                            <div className="absolute top-0 left-0 right-0 h-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                                style={{ background: `linear-gradient(90deg, transparent, ${f.color}, transparent)` }}
                            />
                            <div className="text-3xl mb-4">{f.icon}</div>
                            <h3 className="text-base font-bold font-display mb-2" style={{ color: f.color }}>{f.title}</h3>
                            <p className="text-sm text-theme-muted leading-relaxed">{f.desc}</p>
                            <div className="absolute -bottom-8 -right-8 w-24 h-24 rounded-full opacity-5 group-hover:opacity-10 transition-opacity" style={{ background: f.color }} />
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
}
