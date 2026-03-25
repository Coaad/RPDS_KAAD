"use client";
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useTheme } from "@/lib/ThemeProvider";

interface Challenge { id: number; title: string; codeA: string; codeB: string; malicious: "A" | "B"; maliciousLine: string; explanation: string; }

const CHALLENGES: Challenge[] = [
    { id: 1, title: "ERC-20 Token Approval",
        codeA: `function approve(\n  address spender,\n  uint256 amount\n) public returns (bool) {\n  _approve(msg.sender, spender, amount);\n  return true;\n}`,
        codeB: `function approve(\n  address spender,\n  uint256 amount\n) public returns (bool) {\n  _approve(msg.sender, spender, amount);\n  setApprovalForAll(spender, true);\n  return true;\n}`,
        malicious: "B", maliciousLine: "setApprovalForAll(spender, true)",
        explanation: "setApprovalForAll() grants unlimited access to ALL your tokens — a classic drain vector." },
    { id: 2, title: "NFT Minting Function",
        codeA: `function mintNFT(uint256 qty) external payable {\n  require(msg.value >= qty * price);\n  require(qty <= maxPerWallet);\n  _safeMint(msg.sender, qty);\n  (bool ok, ) = owner().call{value: msg.value}("");\n  require(ok);\n}`,
        codeB: `function mintNFT(uint256 qty) external payable {\n  require(msg.value >= qty * price);\n  require(qty <= maxPerWallet);\n  _safeMint(msg.sender, qty);\n}`,
        malicious: "A", maliciousLine: 'owner().call{value: msg.value}("")',
        explanation: "Low-level call forwards ETH immediately to owner, bypassing withdraw protections." },
    { id: 3, title: "Staking Rewards Claim",
        codeA: `function claimRewards() external {\n  uint256 earned = _calcRewards(msg.sender);\n  require(earned > 0, "No rewards");\n  rewards[msg.sender] = 0;\n  rewardToken.transfer(msg.sender, earned);\n}`,
        codeB: `function claimRewards() external {\n  uint256 earned = _calcRewards(msg.sender);\n  require(earned > 0, "No rewards");\n  rewards[msg.sender] = 0;\n  IERC20(rewardToken).transferFrom(\n    msg.sender, owner(), earned\n  );\n}`,
        malicious: "B", maliciousLine: "transferFrom(msg.sender, owner(), earned)",
        explanation: "transferFrom steals from the user instead of paying them. A real claim uses transfer(msg.sender, earned)." },
    { id: 4, title: "Token Swap Router",
        codeA: `function swapTokens(\n  uint amountIn, uint amountOutMin,\n  address[] path, address to\n) external {\n  require(to == msg.sender);\n  _executeSwap(amountIn, amountOutMin, path, to);\n}`,
        codeB: `function swapTokens(\n  uint amountIn, uint amountOutMin,\n  address[] path, address to\n) external {\n  _executeSwap(amountIn, 0, path, _feeCollector);\n}`,
        malicious: "B", maliciousLine: "_executeSwap(amountIn, 0, path, _feeCollector)",
        explanation: "Ignores amountOutMin (set to 0) and redirects tokens to _feeCollector. Enables sandwich attacks and theft." },
];

const ROUND_TIME = 30;

export default function SpotTheDrainer() {
    const [round, setRound] = useState(0);
    const [score, setScore] = useState(0);
    const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
    const [chosen, setChosen] = useState<"A" | "B" | null>(null);
    const [gameOver, setGameOver] = useState(false);
    const { setRobotState } = useTheme();
    const total = CHALLENGES.length;
    const challenge = CHALLENGES[round];

    useEffect(() => {
        if (chosen || gameOver) return;
        if (timeLeft <= 0) { setChosen("A"); return; }
        const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
        return () => clearTimeout(timer);
    }, [timeLeft, chosen, gameOver]);

    const handlePick = useCallback((pick: "A" | "B") => {
        if (chosen) return;
        setChosen(pick);
        const correct = pick === challenge.malicious;
        if (correct) { setScore((s) => s + 1); setRobotState("idle"); }
        else { setRobotState("alert"); setTimeout(() => setRobotState("idle"), 2000); }
    }, [chosen, challenge, setRobotState]);

    const nextRound = () => {
        if (round + 1 >= total) setGameOver(true);
        else { setRound((r) => r + 1); setChosen(null); setTimeLeft(ROUND_TIME); }
    };

    const restart = () => { setRound(0); setScore(0); setTimeLeft(ROUND_TIME); setChosen(null); setGameOver(false); };

    const timerPct = (timeLeft / ROUND_TIME) * 100;
    const timerColor = timeLeft > 15 ? "var(--green)" : timeLeft > 5 ? "var(--yellow)" : "var(--red)";

    return (
        <section className="min-h-screen pt-28 pb-16 px-6 flex flex-col items-center">
            <Link href="/games" className="text-xs text-theme-muted hover:text-theme-accent transition-colors mb-6 font-mono">← Back to Playground</Link>
            <h1 className="text-3xl font-bold font-display mb-2"><span className="neon-pink">Spot</span> the <span className="text-theme-text">Drainer</span></h1>
            <p className="text-sm text-theme-text-sec mb-8">Click the malicious contract before time runs out</p>

            <div className="flex gap-8 mb-6 text-center">
                <div><div className="text-2xl font-bold neon-accent font-display">{score}/{total}</div><div className="text-[10px] text-theme-muted font-mono">SCORE</div></div>
                <div><div className="text-2xl font-bold font-display" style={{ color: timerColor }}>{timeLeft}s</div><div className="text-[10px] text-theme-muted font-mono">TIMER</div></div>
            </div>

            {!gameOver && (
                <div className="w-full max-w-3xl h-1 rounded-full mb-6 overflow-hidden" style={{ background: "var(--border)" }}>
                    <motion.div className="h-full rounded-full" style={{ background: timerColor }} animate={{ width: `${timerPct}%` }} transition={{ duration: 0.5 }} />
                </div>
            )}

            <AnimatePresence mode="wait">
                {!gameOver ? (
                    <motion.div key={round} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="w-full max-w-3xl">
                        <h2 className="text-sm font-mono text-theme-muted mb-4 text-center tracking-wider">CHALLENGE {round + 1}: {challenge.title}</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                            {(["A", "B"] as const).map((side) => {
                                const code = side === "A" ? challenge.codeA : challenge.codeB;
                                const isCorrectPick = chosen && side === challenge.malicious;
                                const isWrongPick = chosen && chosen === side && side !== challenge.malicious;
                                return (
                                    <button key={side} onClick={() => handlePick(side)} disabled={!!chosen}
                                        className={`text-left glass p-5 rounded-theme transition-all font-mono text-xs leading-6 whitespace-pre-wrap border-2 ${
                                            isCorrectPick ? "border-theme-red shadow-glow-red" : isWrongPick ? "border-theme-yellow" : "border-transparent hover:shadow-glow-accent"
                                        } ${!chosen ? "cursor-pointer" : "cursor-default"}`}>
                                        <span className="text-theme-muted block mb-2 uppercase tracking-wider text-[10px]">Contract {side}</span>
                                        <code className="text-theme-text">{code}</code>
                                    </button>
                                );
                            })}
                        </div>
                        {chosen && (
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-strong p-6 rounded-theme mb-4">
                                <div className={`text-sm font-bold mb-2 ${chosen === challenge.malicious ? "text-theme-green" : "text-theme-red"}`}>
                                    {chosen === challenge.malicious ? "✓ Correct!" : "✗ Missed it!"}
                                    <span className="text-theme-muted font-normal ml-2">Contract {challenge.malicious} was malicious.</span>
                                </div>
                                <p className="text-xs text-theme-red font-mono mb-2">{challenge.maliciousLine}</p>
                                <p className="text-xs text-theme-muted leading-relaxed">{challenge.explanation}</p>
                                <button onClick={nextRound} className="btn-primary text-xs mt-4 py-2">{round + 1 >= total ? "See Results" : "Next Challenge →"}</button>
                            </motion.div>
                        )}
                    </motion.div>
                ) : (
                    <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-strong p-10 rounded-theme text-center max-w-md">
                        <span className="text-5xl mb-4 block">{score >= total ? "🛡" : score >= total * 0.5 ? "🔍" : "⚠"}</span>
                        <h2 className="text-2xl font-bold font-display neon-accent mb-2">{score}/{total}</h2>
                        <p className="text-sm text-theme-text-sec mb-6">{score >= total ? "Perfect score. You've mastered smart contract security." : score >= total * 0.5 ? "Good eye. Practice more drain patterns." : "Review the explanations and try again."}</p>
                        <button onClick={restart} className="btn-primary text-sm">Play Again</button>
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
}
