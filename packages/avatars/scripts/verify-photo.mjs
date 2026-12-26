// Run with node packages/avatars/scripts/verify-photo.mjs. Set CHROME_PATH if needed.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

function verifyPhoto(h, createRoot, flushSync, Avatar, AvatarGroup, mountAvatar) {
  const root = createRoot(document.getElementById("root"));
  const render = (component, props) => flushSync(() => root.render(h(component, props)));
  const key = (target, type, key, repeat = false) =>
    target.dispatchEvent(new KeyboardEvent(type, { key, repeat, bubbles: true, cancelable: true }));
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";
  const anna = { name: "Anna", src };
  const calls = [];
  render(AvatarGroup, { names: [anna], interactive: true, onMemberClick: () => calls.push("legacy") });
  const legacy = document.querySelector("img");
  legacy.click();
  key(legacy, "keydown", "Enter");
  check(!calls.length && legacy.tabIndex === -1 && !legacy.hasAttribute("role"), "2.5.0 photo behavior changed");
  render(Avatar, {
    src, interactive: true, onClick: () => calls.push("svg"),
    imgProps: { onClick: () => calls.push("image") },
  });
  document.querySelector("img").click();
  check(calls.join() === "image", "Photo dispatched an SVG handler");
  calls.length = 0;
  render(Avatar, {
    interactive: true, onClick: () => calls.push("click"),
    onKeyDown: e => calls.push("down:" + e.defaultPrevented),
    onKeyUp: e => calls.push("up:" + e.defaultPrevented),
  });
  const original = document.querySelector("svg");
  key(original, "keydown", "Enter");
  key(original, "keydown", " ");
  key(original, "keyup", " ");
  check(calls.join() === "click,down:true,down:true,click,up:true", "2.5.0 SVG key order changed");
  calls.length = 0;
  render(AvatarGroup, {
    names: [anna, "Bob"], interactive: true, interactivePhotos: true, variant: "blocks",
    onMemberClick: (item, index) => calls.push([item, index]),
  });
  const photo = document.querySelector("img");
  const svg = document.querySelector("svg");
  photo.click();
  check(calls.length === 1 && calls[0][0] === anna && calls[0][1] === 0, "Photo click lost its member or index");
  for (const [index, target] of [photo, svg].entries()) {
    target.focus();
    check(target.tabIndex === 0 && document.activeElement === target, "Member must accept focus");
    check(target.getAttribute("role") === "button", "Member must expose a button");
    const before = calls.length;
    key(target, "keydown", "Enter");
    check(calls.length === before + 1, "Enter must activate on keydown");
    key(target, "keydown", "Enter", true);
    key(target, "keyup", "Enter");
    key(target, "keydown", "Escape");
    check(!key(target, "keydown", " "), "Space must prevent scrolling");
    check(calls.length === before + 1, "Repeated Enter, Escape or Space keydown triggered activation");
    key(target, "keyup", " ");
    check(calls.length === before + 2 && calls.slice(before).every(([, i]) => i === index),
      "Keyboard activation must reach the correct member once per press");
  }
  check(matchMedia("(prefers-reduced-motion: reduce)").matches, "Expected reduced motion");
  check(getComputedStyle(photo).transitionDuration === "0s", "Photo lift must respect reduced motion");
  check(getComputedStyle(svg).animationName === "none", "Reduced motion must suppress SVG pop");
  photo.focus();
  flushSync(() => photo.dispatchEvent(new Event("error")));
  const fallback = document.querySelector("svg");
  check(document.activeElement === fallback && fallback !== svg, "Failed photo must preserve focus on fallback");
  key(fallback, "keydown", "Enter");
  check(calls.length === 6 && calls[5][0] === anna && calls[5][1] === 0, "Fallback lost its member callback");
  check(getComputedStyle(fallback).animationName === "none", "Fallback ignored reduced motion");

  const pair = ["Ananya", "Tara"];
  const group = { max: 2, variant: "blocks", avoidDuplicates: true, interactive: true, interactivePhotos: true };
  render(AvatarGroup, { ...group, names: pair });
  const ids = () => [...document.querySelectorAll("svg")].map(face => face.dataset.wfId);
  const initial = ids();
  const pinned = { name: "Pinned", avatar: initial[1] };
  render(AvatarGroup, {
    ...group, names: [...pair, anna, pinned], onMemberClick: (item, index) => calls.push([item, index]),
  });
  const toggle = document.querySelector("[data-wf-overflow-btn]");
  check(!document.querySelector("img"), "Collapsed groups must not load extra photos");
  flushSync(() => toggle.click());
  const extra = document.querySelector("[data-wf-extra] img");
  check(ids().join() === [...initial, pinned.avatar].join(), "Expansion changed the original faces");
  check(extra === document.activeElement && extra.parentNode.getAnimations().length === 0,
    "Keyboard expansion must reach the first new member and respect reduced motion");
  extra.click();
  check(calls.at(-1)[0] === anna && calls.at(-1)[1] === 2, "Revealed photo lost its identity or index");
  flushSync(() => key(extra, "keydown", "Escape"));
  check(toggle.ariaExpanded === "false" && document.activeElement === toggle, "Escape must refocus the count");

  const events = [];
  render(Avatar, {
    src, name: "Ada", interactive: true, interactivePhoto: true, motion: "off",
    onClick: () => events.push("click"),
    onImageError: () => events.push("error"),
    imgProps: {
      tabIndex: -1, "aria-label": "Edit Ada",
      onClick: () => events.push("img-click"),
      onKeyDown: () => events.push("down"),
      onKeyUp: () => events.push("up"),
      onError: () => events.push("img-error"),
    },
  });
  const image = document.querySelector("img");
  check(image.tabIndex === -1 && image.getAttribute("aria-label") === "Edit Ada", "imgProps overrides lost");
  key(image, "keydown", " ");
  key(image, "keyup", " ");
  flushSync(() => image.dispatchEvent(new Event("error")));
  check(events.join() === "down,up,img-click,img-error,error", "Unexpected handler calls: " + events);
  check(document.activeElement !== document.querySelector("svg"), "Unfocused photo stole focus on error");
  render(Avatar, { src: src + "#updated", name: "Ada" });
  const updated = document.querySelector("img");
  check(updated.tabIndex === -1 && !updated.hasAttribute("role"), "Static photo became a button");
  root.unmount();

  const host = document.getElementById("root");
  for (const motion of ["auto", "hover", "off", "always"]) {
    const handle = mountAvatar(host, { variant: "blocks", interactive: true, motion });
    const face = host.querySelector("svg");
    key(face, "keydown", "Enter");
    const expected = motion === "always" ? "wf-avatar-pop" : "none";
    check(getComputedStyle(face).animationName === expected, `Unexpected web avatar pop with motion="${motion}" under reduced motion`);
    handle.destroy();
  }
}

const chrome = [
  process.env.CHROME_PATH, process.env.BROWSER_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find((file) => file && existsSync(file));
assert.ok(chrome, "Set CHROME_PATH to Chrome, Chromium or Edge");
const dir = mkdtempSync(join(tmpdir(), "winkfold-photo-"));
try {
  // Keep both compilation and the browser fixture isolated from the workspace build.
  const root = fileURLToPath(new URL("..", import.meta.url));
  const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
  execFileSync(process.execPath, [tsc, "-p", root, "--outDir", dir], { stdio: "inherit" });
  const entry = join(dir, "fixture.js");
  writeFileSync(entry, `
    import { createElement } from "react";
    import { createRoot } from "react-dom/client";
    import { flushSync } from "react-dom";
    import { Avatar, AvatarGroup } from "./index.js";
    import { mountAvatar } from "./web.js";
    try {
      (${verifyPhoto})(createElement, createRoot, flushSync, Avatar, AvatarGroup, mountAvatar);
      document.body.textContent = "passed";
    } catch (error) {
      document.body.textContent = error.message;
    }
  `);
  await build({
    root, configFile: false, publicDir: false, logLevel: "error",
    resolve: { dedupe: ["react", "react-dom"] },
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      outDir: dir, emptyOutDir: false,
      lib: { entry, name: "PhotoTest", formats: ["iife"], fileName: () => "bundle.js" },
    },
  });
  const html = join(dir, "index.html");
  writeFileSync(html, '<!doctype html><div id="root"></div><script src="bundle.js"></script>');
  // Chrome helpers can keep stdout pipes open on Windows after the test has exited.
  const output = join(dir, "result.html");
  const fd = openSync(output, "w");
  try {
    execFileSync(chrome, [
      "--headless", "--no-first-run", "--no-default-browser-check", "--disable-gpu",
      "--force-prefers-reduced-motion", "--dump-dom",
      "--user-data-dir=" + join(dir, "profile"), pathToFileURL(html).href,
    ], { stdio: ["ignore", fd, "inherit"], timeout: 30000, windowsHide: true });
  } finally {
    closeSync(fd);
  }
  const result = readFileSync(output, "utf8");
  assert.equal(result.match(/<body>(.*?)<\/body>/s)?.[1], "passed");
  console.log("Mixed photo and SVG interactions passed.");
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
