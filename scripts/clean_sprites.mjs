import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const defaultInputDir = path.join(projectRoot, "raw_sprites");
const defaultOutputDir = path.join(projectRoot, "public", "assets", "items");

const hasInput = args.includes("--input-dir");
const hasOutput = args.includes("--output-dir");

const pyArgs = [
  path.join(__dirname, "clean_sprites.py"),
  ...(hasInput ? [] : ["--input-dir", defaultInputDir]),
  ...(hasOutput ? [] : ["--output-dir", defaultOutputDir]),
  ...args,
];

const res = spawnSync("python", pyArgs, { stdio: "inherit" });
if (res.error) {
  console.error("Failed to run python:", res.error);
  process.exit(1);
}
process.exit(res.status ?? 1);
