import { execFile, spawn } from "node:child_process";

const root = new URL("../", import.meta.url);
const photoOutput = [];
const active = new Set();
const windows = process.platform === "win32";
const shutdownGraceMs = 3000;
const signals = windows ? ["SIGINT", "SIGTERM"] : ["SIGINT", "SIGTERM", "SIGHUP"];

function closeOutput(child) {
  child.stdout?.destroy();
  child.stderr?.destroy();
}

function runVerifier(script, buffered = false) {
  const child = spawn(process.execPath, [script], {
    cwd: root,
    detached: !windows,
    env: process.env,
    stdio: buffered ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  active.add(child);

  if (buffered) {
    child.stdout.on("data", (chunk) => photoOutput.push([process.stdout, chunk]));
    child.stderr.on("data", (chunk) => photoOutput.push([process.stderr, chunk]));
  }

  const done = new Promise((resolve) => {
    let error;
    let outputTimer;
    child.on("error", (cause) => { error = cause; });
    if (buffered) {
      child.once("exit", () => {
        outputTimer = setTimeout(() => closeOutput(child), shutdownGraceMs);
      });
    }
    child.once("close", (code, signal) => {
      clearTimeout(outputTimer);
      active.delete(child);
      resolve({ script, code, signal, error });
    });
  });

  return done;
}

let finishCancellation;
const cancelled = new Promise((resolve) => { finishCancellation = resolve; });
let shutdownTimer;
let stopping = [];

function signalTree(child, signal) {
  if (!child.pid) return;
  if (windows) {
    execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { timeout: 2500, windowsHide: true }, (error) => {
      if (error) child.kill(signal);
    });
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") {
      console.error(error.message);
      child.kill(signal);
    }
  }
}

function forward(signal) {
  if (shutdownTimer) return;
  process.exitCode = 1;
  stopping = [...active];
  for (const child of stopping) signalTree(child, signal);
  shutdownTimer = setTimeout(() => {
    for (const child of active) {
      if (windows) child.kill("SIGKILL");
      closeOutput(child);
      child.unref();
    }
    finishCancellation([]);
  }, shutdownGraceMs);
}

for (const signal of signals) process.on(signal, forward);

const library = runVerifier("scripts/verify-library-session.mjs");
const photo = runVerifier("packages/avatars/scripts/verify-photo.mjs", true);
const results = await Promise.race([Promise.all([library, photo]), cancelled]);
clearTimeout(shutdownTimer);
if (!windows) {
  for (const child of stopping) signalTree(child, "SIGKILL");
}
for (const signal of signals) process.off(signal, forward);

for (const [stream, chunk] of photoOutput) stream.write(chunk);
for (const { script, code, signal, error } of results) {
  if (error || signal || code !== 0) {
    console.error(`${script}: ${error?.message ?? (signal ? `terminated by ${signal}` : `exited with code ${code}`)}`);
    process.exitCode = 1;
  }
}
