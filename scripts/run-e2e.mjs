import { spawn } from "node:child_process";

const root = new URL("../", import.meta.url);
const photoOutput = [];

function runVerifier(script, buffered = false) {
  const child = spawn(process.execPath, [script], {
    cwd: root,
    env: process.env,
    stdio: buffered ? ["ignore", "pipe", "pipe"] : "inherit",
  });

  if (buffered) {
    child.stdout.on("data", (chunk) => photoOutput.push([process.stdout, chunk]));
    child.stderr.on("data", (chunk) => photoOutput.push([process.stderr, chunk]));
  }

  const done = new Promise((resolve) => {
    let error;
    child.on("error", (cause) => { error = cause; });
    child.once("close", (code, signal) => resolve({ script, code, signal, error }));
  });

  return { child, done };
}

const library = runVerifier("scripts/verify-library-session.mjs");
const photo = runVerifier("packages/avatars/scripts/verify-photo.mjs", true);

function forward(signal) {
  process.exitCode = 1;
  library.child.kill(signal);
  photo.child.kill(signal);
}

process.on("SIGINT", forward);
process.on("SIGTERM", forward);

const results = await Promise.all([library.done, photo.done]);
process.off("SIGINT", forward);
process.off("SIGTERM", forward);

for (const [stream, chunk] of photoOutput) stream.write(chunk);
for (const { script, code, signal, error } of results) {
  if (error || signal || code !== 0) {
    console.error(`${script}: ${error?.message ?? (signal ? `terminated by ${signal}` : `exited with code ${code}`)}`);
    process.exitCode = 1;
  }
}
