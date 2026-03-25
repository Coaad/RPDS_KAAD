/**
 * RDPS_KAAD — Multi-entry Vite build for Chrome Extension
 *
 * Chrome extensions need IIFE for content scripts (injected via manifest,
 * no ES module support) and the popup script (loaded via <script src>).
 * The background service worker also works best as IIFE for MV3.
 *
 * Rollup's IIFE+inlineDynamicImports doesn't support multiple inputs,
 * so we build each entry point as a separate Vite invocation.
 */
import { build, InlineConfig } from "vite";
import { resolve } from "path";

const entries = ["content_script", "background", "popup"] as const;

async function buildAll(): Promise<void> {
    // Clean dist on first build only
    for (let i = 0; i < entries.length; i++) {
        const name = entries[i];
        const config: InlineConfig = {
            configFile: false,
            build: {
                outDir: "dist",
                emptyOutDir: i === 0,
                sourcemap: false,
                minify: "terser",
                lib: {
                    entry: resolve(__dirname, `src/${name}.ts`),
                    name: `RDPS_${name}`,
                    formats: ["iife"],
                    fileName: () => `${name}.js`,
                },
                rollupOptions: {
                    output: {
                        // Ensure Three.js references resolve to the global `THREE`
                        globals: {
                            three: "THREE",
                        },
                    },
                    external: name === "content_script" ? ["three"] : [],
                },
            },
            resolve: {
                alias: {
                    "@": resolve(__dirname, "src"),
                },
            },
        };

        console.log(`\n⚡ Building ${name}...`);
        await build(config);
    }

    console.log("\n✅ All extension scripts built successfully.");
}

buildAll().catch((err) => {
    console.error("Build failed:", err);
    process.exit(1);
});
