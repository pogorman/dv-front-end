import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// The app is served from /work on the portal, so every asset path starts there.
// Sign-in is only registered for http://localhost:3000/work/, so the dev server
// uses port 3000 and refuses to start on any other.
export default defineConfig({
  base: "/work/",
  plugins: [react()],
  // REACT_APP_ is still read so an existing .env keeps working.
  envPrefix: ["VITE_", "REACT_APP_"],
  server: {
    port: 3000,
    strictPort: true,
  },
  preview: {
    port: 3000,
    strictPort: true,
  },
  build: {
    outDir: "build",
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
