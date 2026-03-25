"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function AuthPage() {
    const [mode, setMode] = useState<"wallet" | "email">("wallet");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [walletConnecting, setWalletConnecting] = useState(false);
    const [focused, setFocused] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);

    const simulateWalletConnect = () => {
        setWalletConnecting(true);
        setTimeout(() => {
            setWalletConnecting(false);
            setAuthenticated(true);
            setTimeout(() => setAuthenticated(false), 3000);
        }, 2000);
    };

    return (
        <section className="min-h-screen pt-24 pb-12 flex items-center justify-center px-6">
            <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
                {/* ═══ LEFT: Auth Form ═══ */}
                <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.6 }}
                    className="glass-strong p-8 sm:p-10 rounded-theme"
                >
                    <h1 className="text-2xl font-bold font-display mb-2 text-theme-text">
                        Welcome to RDPS·KAAD
                    </h1>
                    <p className="text-sm text-theme-text-sec mb-8">
                        Connect your wallet or sign in to access the full intelligence dashboard.
                    </p>

                    {/* Mode tabs */}
                    <div className="flex gap-1 p-1 rounded-theme mb-8"
                        style={{ background: "color-mix(in srgb, var(--border) 50%, var(--bg))" }}>
                        {(["wallet", "email"] as const).map((m) => (
                            <button
                                key={m}
                                onClick={() => setMode(m)}
                                className={`flex-1 py-2.5 text-xs font-semibold rounded-theme transition-all duration-200 ${
                                    mode === m
                                        ? "text-white shadow-sm"
                                        : "text-theme-muted hover:text-theme-text"
                                }`}
                                style={mode === m ? { background: "var(--accent)" } : undefined}
                            >
                                {m === "wallet" ? "🦊 Connect Wallet" : "📧  Email Sign In"}
                            </button>
                        ))}
                    </div>

                    <AnimatePresence mode="wait">
                        {mode === "wallet" ? (
                            <motion.div
                                key="wallet"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="space-y-3"
                            >
                                {[
                                    { name: "MetaMask", sub: "Browser extension", icon: "🦊", grad: "from-orange-500 to-amber-600", action: true },
                                    { name: "Phantom", sub: "Solana & Ethereum", icon: "👻", grad: "from-purple-600 to-indigo-700", action: false },
                                    { name: "WalletConnect", sub: "Multi-chain protocol", icon: "🔗", grad: "from-blue-500 to-cyan-600", action: false },
                                ].map((w) => (
                                    <button
                                        key={w.name}
                                        onClick={w.action ? simulateWalletConnect : undefined}
                                        disabled={walletConnecting}
                                        className="w-full flex items-center gap-4 glass p-4 rounded-theme
                                                   transition-all group disabled:opacity-60"
                                    >
                                        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${w.grad} flex items-center justify-center text-lg shadow-sm`}>
                                            {w.icon}
                                        </div>
                                        <div className="text-left flex-1">
                                            <span className="text-sm font-semibold text-theme-text block">{w.name}</span>
                                            <span className="text-[11px] text-theme-muted">{w.sub}</span>
                                        </div>
                                        {walletConnecting && w.action ? (
                                            <motion.div
                                                animate={{ rotate: 360 }}
                                                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                                className="w-5 h-5 border-2 rounded-full"
                                                style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
                                            />
                                        ) : (
                                            <span className="text-sm text-theme-accent group-hover:translate-x-1 transition-transform font-semibold">→</span>
                                        )}
                                    </button>
                                ))}

                                {/* Divider */}
                                <div className="flex items-center gap-3 py-2">
                                    <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
                                    <span className="text-[10px] font-mono text-theme-muted">OR SIGN IN WITH</span>
                                    <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
                                </div>

                                {/* SSO buttons */}
                                <div className="grid grid-cols-3 gap-3">
                                    {[
                                        { name: "Google", icon: "G", bg: "#4285F4" },
                                        { name: "GitHub", icon: "⌥", bg: "#333333" },
                                        { name: "Apple", icon: "⌘", bg: "#000000" },
                                    ].map((sso) => (
                                        <button
                                            key={sso.name}
                                            className="flex items-center justify-center gap-2 py-3 rounded-theme glass text-xs font-semibold text-theme-text
                                                       hover:shadow-glow-accent transition-all"
                                        >
                                            <span className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[10px] font-bold"
                                                style={{ background: sso.bg }}>
                                                {sso.icon}
                                            </span>
                                            {sso.name}
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="email"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="space-y-5"
                            >
                                <div>
                                    <label className="text-[11px] font-mono text-theme-muted tracking-wider uppercase mb-2 block">Email</label>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        onFocus={() => setFocused(true)}
                                        onBlur={() => setFocused(false)}
                                        placeholder="operator@kaad.dev"
                                        className="w-full glass px-4 py-3 rounded-theme text-sm text-theme-text
                                                   placeholder:text-theme-muted outline-none transition-all
                                                   focus:ring-2 focus:ring-theme-accent/30"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-mono text-theme-muted tracking-wider uppercase mb-2 block">Password</label>
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        onFocus={() => setFocused(true)}
                                        onBlur={() => setFocused(false)}
                                        placeholder="••••••••••••"
                                        className="w-full glass px-4 py-3 rounded-theme text-sm text-theme-text
                                                   placeholder:text-theme-muted outline-none transition-all
                                                   focus:ring-2 focus:ring-theme-accent/30"
                                    />
                                </div>
                                <button className="w-full btn-primary justify-center py-3 text-sm">
                                    Sign In
                                </button>
                                <button className="w-full text-xs text-theme-muted hover:text-theme-accent transition-colors py-2">
                                    ✉ Send Magic Link instead
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <p className="text-[10px] text-theme-muted text-center mt-6 font-mono">
                        By connecting, you agree to the RDPS·KAAD terms of service.
                    </p>
                </motion.div>

                {/* ═══ RIGHT: 3D Shield ═══ */}
                <motion.div
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                    className="hidden lg:flex flex-col items-center justify-center"
                >
                    <div className="relative w-72 h-72">
                        {/* Orbiting rings */}
                        <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                            className="absolute inset-0 border-2 border-dashed rounded-full"
                            style={{ borderColor: "color-mix(in srgb, var(--accent) 20%, transparent)" }}
                        />
                        <motion.div
                            animate={{ rotate: -360 }}
                            transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                            className="absolute inset-6 border border-dashed rounded-full"
                            style={{ borderColor: "color-mix(in srgb, var(--accent2) 20%, transparent)" }}
                        />
                        <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                            className="absolute inset-12 border border-dashed rounded-full"
                            style={{ borderColor: "color-mix(in srgb, var(--purple) 30%, transparent)" }}
                        />

                        {/* Central lock */}
                        <motion.div
                            animate={
                                authenticated
                                    ? { scale: [1, 1.2, 1], borderColor: "var(--green)" }
                                    : focused
                                        ? { scale: [1, 1.08, 1] }
                                        : { scale: 1 }
                            }
                            transition={{
                                duration: authenticated ? 0.5 : 1.5,
                                repeat: authenticated ? 0 : (focused ? Infinity : 0),
                            }}
                            className="absolute inset-20 rounded-2xl glass-strong flex items-center justify-center border-2 transition-all"
                            style={{ borderColor: authenticated ? "var(--green)" : "var(--border)" }}
                        >
                            <span className="text-5xl">{authenticated ? "🔓" : "🔐"}</span>
                        </motion.div>

                        {/* Orbiting dots */}
                        {[0, 1, 2].map((i) => (
                            <motion.div
                                key={i}
                                animate={{ rotate: 360 }}
                                transition={{ duration: 6 + i * 2, repeat: Infinity, ease: "linear", delay: i * 0.8 }}
                                className="absolute inset-0"
                            >
                                <div
                                    className="absolute w-3 h-3 rounded-full shadow-lg"
                                    style={{
                                        top: i === 0 ? "4px" : i === 1 ? "50%" : "auto",
                                        bottom: i === 2 ? "8px" : "auto",
                                        left: i === 1 ? "4px" : "50%",
                                        transform: "translate(-50%, -50%)",
                                        background: `var(--${i === 0 ? "accent" : i === 1 ? "accent2" : "purple"})`,
                                        boxShadow: `0 0 10px var(--${i === 0 ? "accent" : i === 1 ? "accent2" : "purple"})`,
                                    }}
                                />
                            </motion.div>
                        ))}
                    </div>

                    <p className="text-theme-muted text-xs text-center mt-6 font-mono tracking-wider">
                        {authenticated ? "✓ AUTHENTICATED" : "SECURE AUTHENTICATION LAYER"}
                    </p>
                </motion.div>
            </div>
        </section>
    );
}
