import { spawn } from "child_process";
import path from "path";

const cmd = process.argv[2] || "dev";
const extraArgs = process.argv.slice(3);

const env = { ...process.env };
const [major, minor] = process.versions.node.split(".").map(Number);
if (major === 22 && minor < 12) {
  const existing = env.NODE_OPTIONS || "";
  if (!existing.includes("--experimental-require-module")) {
    env.NODE_OPTIONS = `${existing} --experimental-require-module`.trim();
  }
}

const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, cmd, ...extraArgs], {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => process.exit(code ?? 0));
