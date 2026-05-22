const { spawnSync } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");

const command = process.execPath;
const script = path.join(__dirname, "test-pipelines.mjs");
const result = spawnSync(command, [script, ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: false,
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

if (typeof result.status === "number") {
  process.exit(result.status);
}

if (os.platform() !== "win32" && result.signal) {
  process.kill(process.pid, result.signal);
}

process.exit(1);
