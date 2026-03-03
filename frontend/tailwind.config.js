/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                cyber: {
                    bg: "#080d1a",
                    surface: "#0d1426",
                    card: "#111827",
                    border: "#1e2d4a",
                    accent: "#00d4ff",
                    green: "#39ff14",
                    yellow: "#ffd700",
                    orange: "#ff8c00",
                    red: "#ff3b5c",
                    purple: "#a855f7",
                    text: "#e0e7ff",
                    muted: "#6b7a9e",
                },
            },
            fontFamily: {
                sans: ["Space Grotesk", "system-ui", "sans-serif"],
                mono: ["JetBrains Mono", "monospace"],
            },
            animation: {
                "pulse-slow": "pulse 3s cubic-bezier(0.4,0,0.6,1) infinite",
                "scan-line": "scanLine 2s linear infinite",
                "glow-accent": "glowAccent 2s ease-in-out infinite alternate",
                "fade-up": "fadeUp 0.4s ease-out forwards",
                "spin-slow": "spin 8s linear infinite",
            },
            keyframes: {
                scanLine: {
                    "0%": { transform: "translateY(-100%)", opacity: "0.6" },
                    "100%": { transform: "translateY(100%)", opacity: "0" },
                },
                glowAccent: {
                    from: { textShadow: "0 0 6px #00d4ff" },
                    to: { textShadow: "0 0 18px #00d4ff, 0 0 32px #00d4ff" },
                },
                fadeUp: {
                    from: { opacity: "0", transform: "translateY(10px)" },
                    to: { opacity: "1", transform: "translateY(0)" },
                },
            },
            boxShadow: {
                "glow-accent": "0 0 16px 2px rgba(0,212,255,0.25)",
                "glow-red": "0 0 16px 2px rgba(255,59,92,0.35)",
                "glow-green": "0 0 16px 2px rgba(57,255,20,0.25)",
                "glow-yellow": "0 0 16px 2px rgba(255,215,0,0.25)",
                "card": "0 4px 24px rgba(0,0,0,0.5)",
            },
        },
    },
    plugins: [],
};
