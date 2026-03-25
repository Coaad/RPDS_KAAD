"use client";
import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";

export type ThemeMode = "dark" | "light" | "fun";

interface ThemeContextValue {
    theme: ThemeMode;
    setTheme: (t: ThemeMode) => void;
    cycleTheme: () => void;
    /** Robot state driven by scanner */
    robotState: "idle" | "scanning" | "alert";
    setRobotState: (s: "idle" | "scanning" | "alert") => void;
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: "dark",
    setTheme: () => {},
    cycleTheme: () => {},
    robotState: "idle",
    setRobotState: () => {},
});

export function useTheme() {
    return useContext(ThemeContext);
}

const CYCLE: ThemeMode[] = ["dark", "light", "fun"];

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setThemeRaw] = useState<ThemeMode>("dark");
    const [robotState, setRobotState] = useState<"idle" | "scanning" | "alert">("idle");

    const setTheme = useCallback((t: ThemeMode) => {
        setThemeRaw(t);
        if (typeof document !== "undefined") {
            document.documentElement.setAttribute("data-theme", t);
        }
    }, []);

    const cycleTheme = useCallback(() => {
        setThemeRaw((prev) => {
            const next = CYCLE[(CYCLE.indexOf(prev) + 1) % CYCLE.length];
            document.documentElement.setAttribute("data-theme", next);
            return next;
        });
    }, []);

    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme);
    }, [theme]);

    return (
        <ThemeContext.Provider value={{ theme, setTheme, cycleTheme, robotState, setRobotState }}>
            {children}
        </ThemeContext.Provider>
    );
}
