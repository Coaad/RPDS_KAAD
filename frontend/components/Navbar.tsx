"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme, type ThemeMode } from "@/lib/ThemeProvider";

const NAV_LINKS = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/games", label: "Playground" },
];

const THEME_ICONS: Record<ThemeMode, string> = {
    dark: "🌙",
    light: "☀️",
    fun: "🎮",
};

const THEME_LABELS: Record<ThemeMode, string> = {
    dark: "Dark",
    light: "Light",
    fun: "Fun",
};

export default function Navbar() {
    const [scrolled, setScrolled] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const pathname = usePathname();
    const { theme, cycleTheme } = useTheme();

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 30);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <motion.nav
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
                scrolled
                    ? "bg-[var(--bg)]/85 backdrop-blur-xl border-b border-theme-border shadow-lg"
                    : "bg-transparent"
            }`}
        >
            <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                {/* Logo */}
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="relative w-9 h-9">
                        <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-theme-accent to-theme-accent2 opacity-80 group-hover:opacity-100 transition-opacity" />
                        <div className="absolute inset-[2px] rounded-[10px] bg-theme-bg flex items-center justify-center">
                            <span className="text-[11px] font-bold neon-accent font-mono">R·K</span>
                        </div>
                    </div>
                    <div className="hidden sm:block">
                        <span className="text-sm font-bold tracking-wider text-theme-text font-display block leading-tight">
                            RDPS·KAAD
                        </span>
                        <span className="text-[8px] text-theme-muted tracking-[3px] uppercase">
                            Cyber Intel
                        </span>
                    </div>
                </Link>

                {/* Desktop nav */}
                <div className="hidden md:flex items-center gap-1">
                    {NAV_LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={`relative px-4 py-2 text-sm font-medium transition-colors rounded-theme ${
                                pathname === link.href
                                    ? "text-theme-accent"
                                    : "text-theme-muted hover:text-theme-text"
                            }`}
                        >
                            {link.label}
                            {pathname === link.href && (
                                <motion.div
                                    layoutId="nav-pill"
                                    className="absolute inset-0 rounded-theme -z-10"
                                    style={{ background: "color-mix(in srgb, var(--accent) 10%, transparent)" }}
                                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                />
                            )}
                        </Link>
                    ))}
                </div>

                {/* Right side: Theme toggle + CTA + Hamburger */}
                <div className="flex items-center gap-2">
                    {/* Theme toggle */}
                    <motion.button
                        onClick={cycleTheme}
                        whileTap={{ scale: 0.9, rotate: 20 }}
                        title={`Theme: ${THEME_LABELS[theme]}`}
                        className="w-9 h-9 rounded-theme flex items-center justify-center
                                   glass text-sm hover:shadow-glow-accent transition-all"
                    >
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.span
                                key={theme}
                                initial={{ scale: 0, rotate: -60 }}
                                animate={{ scale: 1, rotate: 0 }}
                                exit={{ scale: 0, rotate: 60 }}
                                transition={{ duration: 0.2 }}
                            >
                                {THEME_ICONS[theme]}
                            </motion.span>
                        </AnimatePresence>
                    </motion.button>

                    {/* CTA */}
                    <Link
                        href="/auth"
                        className="hidden sm:inline-flex btn-primary text-xs py-2 px-5"
                    >
                        ⚡ Launch App
                    </Link>

                    {/* Hamburger */}
                    <button
                        onClick={() => setMenuOpen(!menuOpen)}
                        className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-1.5 rounded-theme glass"
                        aria-label="Menu"
                    >
                        <motion.span animate={menuOpen ? { rotate: 45, y: 5 } : { rotate: 0, y: 0 }} className="w-4 h-[1.5px] bg-theme-text rounded-full block" />
                        <motion.span animate={menuOpen ? { opacity: 0 } : { opacity: 1 }} className="w-4 h-[1.5px] bg-theme-text rounded-full block" />
                        <motion.span animate={menuOpen ? { rotate: -45, y: -5 } : { rotate: 0, y: 0 }} className="w-4 h-[1.5px] bg-theme-text rounded-full block" />
                    </button>
                </div>
            </div>

            {/* Mobile menu */}
            <AnimatePresence>
                {menuOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="md:hidden overflow-hidden glass border-t border-theme-border"
                    >
                        <div className="px-6 py-4 flex flex-col gap-1">
                            {NAV_LINKS.map((link) => (
                                <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}
                                    className={`px-4 py-3 rounded-theme text-sm font-medium transition-colors ${
                                        pathname === link.href ? "text-theme-accent" : "text-theme-muted hover:text-theme-text"
                                    }`}
                                >{link.label}</Link>
                            ))}
                            <Link href="/auth" onClick={() => setMenuOpen(false)} className="btn-primary text-xs py-3 mt-2 justify-center">
                                ⚡ Launch App
                            </Link>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.nav>
    );
}
