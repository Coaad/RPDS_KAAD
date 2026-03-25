import type { Metadata } from "next";
import "./globals.css";
import ClientShell from "@/components/ClientShell";

export const metadata: Metadata = {
    title: "RDPS·KAAD — Cyber Intelligence Core",
    description: "Real-Time Phishing & Web Threat Detection System with AI-powered 3D Guardian. Zero-day Web3 phishing protection.",
    keywords: ["phishing detection", "cybersecurity", "KAAD", "AI threat detection", "Web3 security"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" data-theme="dark" suppressHydrationWarning>
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <meta name="theme-color" content="#0A0A0A" />
            </head>
            <body className="scan-grid min-h-screen antialiased">
                <ClientShell>{children}</ClientShell>
            </body>
        </html>
    );
}
