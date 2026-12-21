import { access, cp, mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";

const basePath = process.env.GITHUB_PAGES_BASE_PATH;
if (basePath !== "" && !/^\/[A-Za-z0-9_.-]+$/.test(basePath ?? "")) {
  throw new Error("Set GITHUB_PAGES_BASE_PATH to an empty string or /repository-name.");
}

const client = join("build", "client");
const artifact = join("build", "pages");
const subdirectory = basePath.slice(1);
const renderedPages = subdirectory ? join(client, subdirectory) : client;

await access(join(renderedPages, "index.html"));
await rm(artifact, { recursive: true, force: true });
await mkdir(artifact);

for (const entry of await readdir(client)) {
  if (entry !== subdirectory) {
    await cp(join(client, entry), join(artifact, entry), { recursive: true });
  }
}

// React Router writes prerendered routes under the basename. Pages adds that prefix when serving the artifact.
if (subdirectory) {
  for (const entry of await readdir(renderedPages)) {
    await cp(join(renderedPages, entry), join(artifact, entry), { recursive: true });
  }
}

await cp(
  join("node_modules", "sql.js", "dist", "sql-wasm.wasm"),
  join(artifact, "sql-wasm.wasm"),
);
