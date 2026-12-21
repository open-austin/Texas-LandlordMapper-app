import { vercelPreset } from "@vercel/react-router/vite";

const pagesBasePath = process.env.GITHUB_PAGES_BASE_PATH;

export default pagesBasePath === undefined
  ? { presets: [vercelPreset()], ssr: true }
  : { basename: pagesBasePath || "/", ssr: false, prerender: true };
