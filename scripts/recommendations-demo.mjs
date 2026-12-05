import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const compiler = path.join(root, "node_modules/typescript/bin/tsc");
const build = spawnSync(process.execPath, [compiler, "--module", "commonjs", "--moduleResolution", "node", "--target", "ES2022", "--esModuleInterop", "--skipLibCheck", "--strict", "--outDir", "build/recommendations", "lib/recommendations/scenarios.ts"], { cwd: root, stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);
const require = createRequire(import.meta.url);
const { runScenarios } = require(path.join(root, "build/recommendations/scenarios.js"));
console.log(JSON.stringify(runScenarios(), null, 2));
