"use client";
import { ThemeProvider } from "@/lib/ThemeProvider";
import Navbar from "@/components/Navbar";
import dynamic from "next/dynamic";

const Guardian3D = dynamic(() => import("@/components/Guardian3D"), { ssr: false });

export default function ClientShell({ children }: { children: React.ReactNode }) {
    return (
        <ThemeProvider>
            <div className="ambient-glow" />
            <Navbar />
            <Guardian3D />
            <main className="relative z-10">{children}</main>
        </ThemeProvider>
    );
}
