"use client";
import { useState, useCallback } from "react";
import { motion, AnimatePresence, type PanInfo } from "framer-motion";
import Link from "next/link";
import { useTheme } from "@/lib/ThemeProvider";

const URL_DECK = [
    { url: "https://metamask.io/download", isPhish: false },
    { url: "https://metamask-secure-login.com/verify", isPhish: true },
    { url: "https://app.uniswap.org/#/swap", isPhish: false },
    { url: "https://un1swap-exchange.net/swap", isPhish: true },
    { url: "https://opensea.io/collection/boredapes", isPhish: false },
    { url: "https://0pensea-verify.com/collection/claim", isPhish: true },
    { url: "https://etherscan.io/tx/0x12abc", isPhish: false },
    { url: "https://ethereum-airdrop.claim-reward.xyz", isPhish: true },
    { url: "https://coinbase.com/signin", isPhish: false },
    { url: "https://c0inbase-support.help/verify-account", isPhish: true },
    { url: "https://aave.com/governance", isPhish: false },
    { url: "https://wallet-connect-bridge.online/pair", isPhish: true },
];

export default function PhishOrLegit() {
    const [index, setIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [streak, setStreak] = useState(0);
    const [feedback, setFeedback] = useState<null | "correct" | "wrong">(null);
    const [direction, setDirection] = useState<"left" | "right" | null>(null);
    const [gameOver, setGameOver] = useState(false);
    const { setRobotState } = useTheme();

    const current = URL_DECK[index];
    const total = URL_DECK.length;

    const handleAnswer = useCallback((answeredPhish: boolean) => {
        if (!current || gameOver) return;
        const correct = answeredPhish === current.isPhish;
        setFeedback(correct ? "correct" : "wrong");
        setRobotState(correct ? "idle" : "alert");
        if (correct) { setScore((s) => s + 1); setStreak((s) => s + 1); }
        else { setStreak(0); }
        setDirection(answeredPhish ? "left" : "right");

        setTimeout(() => {
            setFeedback(null);
            setDirection(null);
            setRobotState("idle");
            if (index + 1 >= total) setGameOver(true);
            else setIndex((i) => i + 1);
        }, 800);
    }, [current, index, total, gameOver, setRobotState]);

    const handleDragEnd = (_: any, info: PanInfo) => {
        if (Math.abs(info.offset.x) > 100) handleAnswer(info.offset.x < 0);
    };

    const restart = () => { setIndex(0); setScore(0); setStreak(0); setFeedback(null); setGameOver(false); };

    return (
        <section className="min-h-screen pt-28 pb-16 px-6 flex flex-col items-center">
            <Link href="/games" className="text-xs text-theme-muted hover:text-theme-accent transition-colors mb-6 font-mono">← Back to Playground</Link>
            <h1 className="text-3xl font-bold font-display mb-2"><span className="neon-accent">Phish</span> or <span className="text-theme-text">Legit?</span></h1>
            <p className="text-sm text-theme-text-sec mb-8">Swipe left for phish, right for legit</p>

            <div className="flex gap-8 mb-8 text-center">
                <div><div className="text-2xl font-bold neon-accent font-display">{score}</div><div className="text-[10px] text-theme-muted font-mono">SCORE</div></div>
                <div><div className="text-2xl font-bold neon-pink font-display">{streak}</div><div className="text-[10px] text-theme-muted font-mono">STREAK</div></div>
                <div><div className="text-2xl font-bold text-theme-text font-display">{index + 1}/{total}</div><div className="text-[10px] text-theme-muted font-mono">ROUND</div></div>
            </div>

            <div className="relative w-full max-w-md h-64 flex items-center justify-center mb-8">
                <AnimatePresence mode="wait">
                    {!gameOver && current ? (
                        <motion.div key={index} drag="x" dragConstraints={{ left: 0, right: 0 }} onDragEnd={handleDragEnd}
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1, rotateZ: direction === "left" ? -15 : direction === "right" ? 15 : 0, x: direction === "left" ? -300 : direction === "right" ? 300 : 0 }}
                            exit={{ scale: 0.6, opacity: 0 }}
                            transition={{ duration: direction ? 0.4 : 0.3 }}
                            className={`absolute glass-strong p-8 rounded-theme cursor-grab active:cursor-grabbing w-full border-2 transition-colors ${
                                feedback === "correct" ? "border-theme-green shadow-glow-green" : feedback === "wrong" ? "border-theme-red shadow-glow-red" : "border-transparent"
                            }`}>
                            <p className="text-[10px] font-mono text-theme-muted tracking-wider mb-4 uppercase">Analyze this URL</p>
                            <p className="text-lg font-mono text-theme-text break-all leading-relaxed mb-4">{current.url}</p>
                            {feedback && (
                                <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}
                                    className={`text-center text-sm font-bold ${feedback === "correct" ? "text-theme-green" : "text-theme-red"}`}>
                                    {feedback === "correct" ? "✓ Correct!" : `✗ Wrong! — ${current.isPhish ? "It was a phish!" : "It was legit!"}`}
                                </motion.div>
                            )}
                        </motion.div>
                    ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-strong p-10 rounded-theme text-center w-full">
                            <span className="text-5xl mb-4 block">{score >= total * 0.8 ? "🏆" : score >= total * 0.5 ? "👏" : "📚"}</span>
                            <h2 className="text-2xl font-bold font-display neon-accent mb-2">{score}/{total}</h2>
                            <p className="text-sm text-theme-text-sec mb-6">{score >= total * 0.8 ? "Exceptional threat awareness!" : score >= total * 0.5 ? "Decent instincts — keep training." : "More practice recommended."}</p>
                            <button onClick={restart} className="btn-primary text-sm">Play Again</button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {!gameOver && (
                <div className="flex gap-6">
                    <button onClick={() => handleAnswer(true)} className="btn-secondary text-sm py-3 px-8" disabled={!!feedback}>🎣 Phish</button>
                    <button onClick={() => handleAnswer(false)} className="btn-primary text-sm py-3 px-8" disabled={!!feedback}>✓ Legit</button>
                </div>
            )}
        </section>
    );
}
