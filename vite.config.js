import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

const pagesBasePath = process.env.GITHUB_PAGES_BASE_PATH;

export default defineConfig({
  base: pagesBasePath ? `${pagesBasePath}/` : "/",
  plugins: [reactRouter()],
  // Use polling in dev to avoid hitting OS file‑watch limits (EMFILE) on some systems.
  server: {
    watch: {
      usePolling: true,
      interval: 750,
    },
  },
});
