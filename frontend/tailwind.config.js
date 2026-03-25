/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                theme: {
                    bg: "var(--bg)",
                    "bg-deep": "var(--bg-deep)",
                    surface: "var(--surface)",
                    card: "var(--card)",
                    border: "var(--border)",
                    accent: "var(--accent)",
                    accent2: "var(--accent2)",
                    purple: "var(--purple)",
                    violet: "var(--violet)",
                    green: "var(--green)",
                    yellow: "var(--yellow)",
                    red: "var(--red)",
                    text: "var(--text)",
                    "text-sec": "var(--text-sec)",
                    muted: "var(--muted)",
                },
            },
            fontFamily: {
                sans: ["var(--font-body)"],
                display: ["var(--font-display)"],
                mono: ["JetBrains Mono", "monospace"],
                pixel: ["Press Start 2P", "monospace"],
            },
            borderRadius: {
                theme: "var(--radius)",
            },
            boxShadow: {
                "glow-accent": "0 0 20px var(--glow1)",
                "glow-pink": "0 0 20px var(--glow2)",
                "glow-red": "0 0 16px rgba(255,59,92,0.35)",
                "glow-green": "0 0 16px rgba(34,255,102,0.25)",
                glass: "0 8px 32px rgba(0,0,0,0.3), inset 0 0 0 1px var(--glass-border)",
            },
            animation: {
                float: "float 4s ease-in-out infinite",
                "pulse-glow": "pulseGlow 2s ease-in-out infinite",
                "spin-slow": "spin 8s linear infinite",
            },
        },
    },
    plugins: [],
};
