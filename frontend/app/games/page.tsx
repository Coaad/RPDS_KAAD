"use client";
import { motion } from "framer-motion";
import Link from "next/link";

const GAMES = [
    { id: "phish", title: "Phish or Legit?", subtitle: "Tinder for URLs", desc: "Think you can spot a phishing URL? Swipe right for legit, left for phish. The AI Guardian reacts to your every decision.", icon: "🎣", color: "var(--accent)" },
    { id: "drainer", title: "Spot the Drainer", subtitle: "Code Inspection Challenge", desc: "Two smart contract snippets. One is clean, one will drain your wallet. Find the malicious line before the timer runs out.", icon: "🕵️", color: "var(--accent2)" },
];

export default function GamesHub() {
    return (
        <>
            <section className="pt-32 pb-16 px-6 text-center">
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-mono tracking-[4px] text-theme-muted uppercase mb-4">// Playground</motion.p>
                <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                    className="text-4xl sm:text-5xl font-black font-display mb-6">
                    <span className="text-theme-text">Sharpen Your</span><br />
                    <span className="gradient-text">Cyber Instincts</span>
                </motion.h1>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
                    className="text-theme-text-sec max-w-lg mx-auto text-sm leading-relaxed">
                    Gamified cybersecurity education. Learn to identify phishing attacks and malicious smart contracts through interactive challenges.
                </motion.p>
            </section>

            <section className="px-6 pb-24">
                <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
                    {GAMES.map((game, i) => (
                        <motion.div key={game.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.15 }}>
                            <Link href={`/games/${game.id}`} className="block group">
                                <div className="glass-strong p-8 rounded-theme relative overflow-hidden transition-all duration-300 group-hover:translate-y-[-4px] group-hover:shadow-glow-accent">
                                    <div className="relative z-10">
                                        <span className="text-4xl mb-4 block">{game.icon}</span>
                                        <h2 className="text-xl font-bold font-display mb-1" style={{ color: game.color }}>{game.title}</h2>
                                        <p className="text-[10px] font-mono tracking-wider text-theme-muted uppercase mb-3">{game.subtitle}</p>
                                        <p className="text-sm text-theme-muted leading-relaxed mb-4">{game.desc}</p>
                                        <span className="inline-flex items-center gap-2 text-xs font-medium group-hover:translate-x-1 transition-transform" style={{ color: game.color }}>
                                            Play Now <span>→</span>
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        </motion.div>
                    ))}
                </div>
            </section>
        </>
    );
}
