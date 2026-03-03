import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "RPDS – KAAD Cyber Intelligence Core",
    description:
        "Real-Time Phishing & Web Threat Detection System. Architected by KAAD (King Aksharaditya Deolia).",
    keywords: ["phishing detection", "cybersecurity", "KAAD", "AI threat detection"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className="dark">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <meta name="theme-color" content="#080d1a" />
            </head>
            <body className="scan-grid min-h-screen antialiased">{children}</body>
        </html>
    );
}
