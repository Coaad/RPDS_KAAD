import { defineConfig } from "vite";
import { resolve } from "path";

/**
 * Chrome extension build config.
 * Each entry (content_script, background, popup) is built as a separate
 * self-contained IIFE bundle — no ES module imports at runtime.
 *
 * We use `lib` mode per-entry via a custom build script, but for simplicity
 * we switch to `es` format and let Vite handle code-splitting, since the
 * content_script loads Three.js from vendor/ (not bundled).
 */
export default defineConfig({
    build: {
        outDir: "dist",
        emptyOutDir: true,
        sourcemap: false,
        minify: "terser",
        rollupOptions: {
            input: {
                content_script: resolve(__dirname, "src/content_script.ts"),
                background: resolve(__dirname, "src/background.ts"),
                popup: resolve(__dirname, "src/popup.ts"),
            },
            output: {
                entryFileNames: "[name].js",
                chunkFileNames: "chunks/[name]-[hash].js",
                assetFileNames: "assets/[name][extname]",
                format: "es",
            },
            // Three.js is loaded as a vendor script via manifest, not bundled
            external: [],
        },
    },
    resolve: {
        alias: {
            "@": resolve(__dirname, "src"),
        },
    },
});
