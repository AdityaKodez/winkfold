import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import catalog from "@winkfold/avatars/catalog" with { type: "json" };
import { ALL_AVATARS, resolveAvatar, resolveSeason } from "@winkfold/avatars/core";

const ROOT_DIR = fileURLToPath(new URL("..", import.meta.url));
const NEXT_BIN = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");

function findBrowserExecutable() {
  const envPath = process.env.CHROME_PATH || process.env.BROWSER_PATH;
  if (envPath && existsSync(envPath)) return envPath;

  const candidates = [];
  if (process.platform === "win32") {
    const programFiles = process.env.ProgramFiles || "C:\\Program Files";
    const programFilesX86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA || "";
    candidates.push(
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe")
    );
    const pwDir = path.join(localAppData, "ms-playwright");
    if (existsSync(pwDir)) {
      for (const entry of readdirSync(pwDir)) {
        if (entry.startsWith("chromium-")) {
          candidates.push(path.join(pwDir, entry, "chrome-win", "chrome.exe"));
        }
      }
    }
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    );
  } else {
    candidates.push(
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser"
    );
  }

  const found = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    throw new Error(
      "Could not find Chrome, Chromium, or Edge. Set CHROME_PATH to a browser executable."
    );
  }
  return found;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Unable to allocate a free TCP port.")));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

async function waitForHttp(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
      lastError = new Error(`HTTP ${res.status} from ${url}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${url}: ${lastError?.message ?? "unknown error"}`);
}

function startNextServer(port) {
  if (!existsSync(path.join(ROOT_DIR, ".next", "BUILD_ID"))) {
    throw new Error("Missing .next production build. Run `npm run build` before `npm test`.");
  }
  const child = spawn(
    process.execPath,
    [NEXT_BIN, "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: ROOT_DIR,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    }
  );
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  return {
    child,
    getStderr: () => stderr,
  };
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Set();

    ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id !== undefined) {
        const entry = this.pending.get(message.id);
        if (!entry) return;
        this.pending.delete(message.id);
        if (message.error) {
          entry.reject(new Error(`CDP ${entry.method}: ${message.error.message}`));
        } else {
          entry.resolve(message.result);
        }
      } else {
        for (const listener of this.eventListeners) {
          listener(message);
        }
      }
    });

    ws.addEventListener("close", () => {
      for (const [, entry] of this.pending) {
        entry.reject(new Error(`CDP ${entry.method}: connection closed`));
      }
      this.pending.clear();
    });
  }

  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", () => reject(new Error(`WebSocket error connecting to ${wsUrl}`)), {
        once: true,
      });
    });
    return new CdpClient(ws);
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  onEvent(listener) {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  close() {
    this.ws.close();
  }
}

async function launchBrowser() {
  const executable = findBrowserExecutable();
  const userDataDir = await mkdtemp(path.join(os.tmpdir(), "winkfold-cdp-"));
  const debugPort = await getFreePort();
  const child = spawn(
    executable,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  const versionRes = await waitForHttp(`http://127.0.0.1:${debugPort}/json/version`, 20_000);
  const versionInfo = await versionRes.json();
  const cdp = await CdpClient.connect(versionInfo.webSocketDebuggerUrl);

  return {
    cdp,
    async close() {
      try {
        await Promise.race([
          cdp.send("Browser.close"),
          new Promise((resolve) => setTimeout(resolve, 1500).unref()),
        ]);
      } catch {
        // Browser may already be closing.
      }
      cdp.close();
      await stopChild(child);
      await rm(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(
        () => {}
      );
    },
  };
}

async function openSessionPage(cdp, url, readySelector = ".wf-lib-shape-dock") {
  const { browserContextId } = await cdp.send("Target.createBrowserContext");
  const { targetId } = await cdp.send("Target.createTarget", {
    url: "about:blank",
    browserContextId,
  });
  const { sessionId } = await cdp.send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });

  const errors = [];
  const unsubscribe = cdp.onEvent((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params.exceptionDetails?.text || "Uncaught exception");
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      const text = (msg.params.args || []).map((arg) => arg.value ?? arg.description ?? "").join(" ");
      errors.push(`console.error: ${text}`);
    }
  });

  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);

  async function evalJson(expression) {
    const result = await cdp.send(
      "Runtime.evaluate",
      {
        expression,
        awaitPromise: true,
        returnByValue: true,
      },
      sessionId
    );
    if (result.exceptionDetails) {
      throw new Error(
        `Page evaluation failed: ${result.exceptionDetails.exception?.description || result.exceptionDetails.text}`
      );
    }
    return result.result.value;
  }

  async function waitFor(predicateExpression, description, timeoutMs = 15_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const value = await evalJson(predicateExpression);
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out waiting for ${description}`);
  }

  await cdp.send("Page.navigate", { url }, sessionId);
  await waitFor(
    `document.readyState === "complete" && Boolean(document.querySelector(${JSON.stringify(readySelector)}))`,
    `${url} to load`
  );

  return {
    sessionId,
    errors,
    evalJson,
    waitFor,
    async dispose() {
      unsubscribe();
      await cdp.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
    },
  };
}

async function copyCode(session, selector) {
  return session.evalJson(`(() => {
    let copied;
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async text => { copied = text; },
    } });
    try {
      document.querySelector(${JSON.stringify(selector)}).click();
      return copied;
    } finally {
      delete navigator.clipboard;
    }
  })()`);
}

function copyCardJsx(session, avatarId) {
  return copyCode(session, `[data-avatar-card="${avatarId}"] button.wf-lib-mini-link`);
}

async function checkPlanets(session) {
  const card = 'document.querySelector(\'[data-avatar-card="planets/opal"]\')';
  const { color } = resolveAvatar({ avatar: "planets/opal", name: "Opal", colors: "vivid" });
  assert.equal(await session.evalJson(`${card}.querySelector("feFlood").getAttribute("flood-color")`), color);
  assert.match(await copyCardJsx(session, "planets/opal"), /name="Opal" colors="vivid"/);
  const href = await session.evalJson(`${card}.querySelector("a[download]").href`);
  const original = await fetch(href);
  const svg = await original.text();
  assert.ok(svg.includes(`flood-color="${color}"`) && svg.includes('-color)">'));
  const winter = await fetch(href + "&season=winter");
  assert.equal(await winter.text(), svg);
  assert.equal(winter.headers.get("etag"), original.headers.get("etag"));
  assert.equal(winter.headers.get("content-disposition"), original.headers.get("content-disposition"));

  await session.evalJson(`${card}.querySelector(".wf-lib-avatar-trigger").click()`);
  await session.waitFor(`document.querySelector('.wf-inspector-hero [data-wf-id="planets/opal"]') !== null`, "Opal inspector");
  assert.ok(await session.evalJson(`!document.querySelector(".wf-inspector-season-trigger, .wf-inspector-seasons")`));
  assert.equal(await session.evalJson(`document.querySelector(".wf-inspector-hero feFlood").getAttribute("flood-color")`), color);
  const snippet = await copyCode(session, ".wf-inspector-code-tray .wf-code-copy");
  assert.match(snippet, /colors="vivid"/);
  assert.doesNotMatch(snippet, /season=/);
  await session.evalJson("history.back()");
  await session.waitFor(`!document.querySelector(".wf-inspector-panel")`, "close Planets inspector");
}

async function checkSquareRefresh(cdp, session) {
  const { sessionId } = session;
  // Start sampling before any app code runs, including on a cold reload.
  const scriptToEvaluateOnLoad = `
    window.visibleShapes = new Set();
    requestAnimationFrame(function sample() {
      const avatar = document.querySelector("[data-avatar-card] svg[data-wf-shape]");
      const selected = document.querySelector('.wf-lib-shape-pill[aria-checked="true"]');
      const image = document.querySelector("[data-avatar-card] img");
      if (avatar?.checkVisibility({ visibilityProperty: true })) visibleShapes.add(avatar.dataset.wfShape);
      if (image?.currentSrc && image.checkVisibility({ visibilityProperty: true })) {
        visibleShapes.add(new URL(image.currentSrc).searchParams.get("shape") ?? "auto");
      }
      if (selected?.checkVisibility({ visibilityProperty: true })) visibleShapes.add(selected.ariaLabel.toLowerCase());
      if (!window.stopSampling) requestAnimationFrame(sample);
    });
  `;
  const loaded = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error("Timed out reloading Library"));
    }, 30_000);
    const unsubscribe = cdp.onEvent((event) => {
      if (event.sessionId !== sessionId || event.method !== "Page.loadEventFired") return;
      clearTimeout(timeout);
      unsubscribe();
      resolve();
    });
  });
  await Promise.all([loaded, cdp.send("Page.reload", { ignoreCache: true, scriptToEvaluateOnLoad }, sessionId)]);
  await session.waitFor(
    `window.visibleShapes?.has("square") && !document.querySelector("main > script:not([type])")`,
    "Square to be visible after reload"
  );
  const shapes = await session.evalJson(`(window.stopSampling = true, [...visibleShapes])`);
  assert.deepEqual(shapes, ["square"], "A refresh must never paint a different shape");
}

function stopChild(child) {
  return new Promise((resolve) => {
    const finish = () => {
      child?.stdout?.destroy();
      child?.stderr?.destroy();
      child?.unref();
      resolve();
    };
    if (!child || child.exitCode !== null) {
      finish();
      return;
    }
    const timer = setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL");
      finish();
    }, 3000);
    timer.unref();
    child.once("exit", () => {
      clearTimeout(timer);
      finish();
    });
    if (process.platform === "win32" && child.pid) {
      execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], () => {
        if (child.exitCode === null) child.kill();
      });
    } else {
      child.kill();
    }
  });
}

const configuredName = "D'Angelo";
const configuredHtmlName = "D&#39;Angelo";
const configuredPack = "profiles";
const configuredShape = "circle";
const expectedAvatar = resolveAvatar({
  name: configuredName,
  variant: configuredPack,
  shape: configuredShape,
});
const expectedImport = `import { ProfilesAvatar } from "@winkfold/avatars/${configuredPack}";`;
const expectedJsx = `<ProfilesAvatar name="${configuredName}" shape="${configuredShape}" size={56} interactive />`;

let serverHandle = null;
let browser = null;

try {
  let baseUrl = process.env.BASE_URL;
  if (!baseUrl) {
    const port = await getFreePort();
    serverHandle = startNextServer(port);
    baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${baseUrl}/library`, 30_000);

    const html = await (await fetch(baseUrl)).text();
    const asset = html.match(/<img [^>]*?src="(\/art\/[^"]+\.svg\?v=[\da-f]{16})"/)?.[1];
    assert.ok(asset, "The hero must use a content-versioned SVG");
    const art = await fetch(new URL(asset, baseUrl));
    assert.equal(art.status, 200);
    assert.match(art.headers.get("cache-control") ?? "", /immutable/);
    const original = await fetch(new URL(asset.split("?")[0], baseUrl));
    assert.doesNotMatch(original.headers.get("cache-control") ?? "", /immutable/);
    assert.equal(await art.text(), await original.text());
    const outdated = await fetch(new URL(asset + "0", baseUrl));
    assert.doesNotMatch(outdated.headers.get("cache-control") ?? "", /immutable/);
  }

  browser = await launchBrowser();

  // A direct visit must fit the whole stage before any client-side navigation.
  const home = await openSessionPage(browser.cdp, `${baseUrl}/`, ".wf-hero");
  try {
    const layout = await home.evalJson(`({
      heroTop: document.querySelector(".wf-hero").getBoundingClientRect().top,
      visibleBanks: [...document.querySelectorAll(".wf-snow")].filter(bank => {
        const rect = bank.getBoundingClientRect();
        return rect.height > 0 && rect.top < innerHeight && rect.bottom <= innerHeight + 2;
      }).length,
    })`);
    assert.deepEqual(layout, { heroTop: 0, visibleBanks: 2 }, "The navbar must not push the snow below the viewport");
  } finally {
    await home.dispose();
  }

  // Unmatched routes can have no selected layout segment, just like the homepage.
  const missing = await openSessionPage(browser.cdp, `${baseUrl}/lost-in-space`, ".wf-missing-page");
  try {
    const belowNav = await missing.evalJson(`
      document.querySelector(".wf-missing-page").getBoundingClientRect().top >=
      document.querySelector(".wf-nav").getBoundingClientRect().bottom
    `);
    assert.ok(belowNav, "The 404 page must start below the navbar");
  } finally {
    await missing.dispose();
  }

  // A long jump must land at the actual heading even when sections above it were deferred.
  const docsPage = await openSessionPage(browser.cdp, `${baseUrl}/docs`, ".wf-docs-toc-group");
  try {
    await browser.cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 760, deviceScaleFactor: 1, mobile: false,
    }, docsPage.sessionId);
    const nav = await docsPage.evalJson(`(async () => {
      await document.fonts.ready;
      const groups = [...document.querySelectorAll(".wf-docs-toc-group")];
      const links = [...document.querySelectorAll(".wf-docs-toc-link")];
      groups[0].querySelector("summary").click();
      document.querySelector('.wf-docs-toc-link[href="#subpaths"]').click();
      return {
        open: groups.map(group => group.open),
        links: links.map(link => link.hash.slice(1)),
        headings: [...document.querySelectorAll(".wf-docs-section-title")].map(h => h.id),
      };
    })()`);
    assert.deepEqual(nav.open, [false, true, true, true]);
    assert.deepEqual(nav.links, nav.headings);
    await docsPage.waitFor(`(() => {
      const heading = document.getElementById("subpaths");
      const offset = parseFloat(getComputedStyle(heading).scrollMarginTop);
      return document.querySelector(".wf-docs-toc-link[aria-current]")?.hash === "#subpaths"
        && Math.abs(heading.getBoundingClientRect().top - offset) < 2
        && !document.querySelector(".wf-docs-toc-group").open;
    })()`, "Package imports to be active without reopening Getting started");
    const teamFaces = `[...document.querySelectorAll(".wf-team-face svg[data-wf-id]")].map(svg => svg.dataset.wfId)`;
    const original = ["bauhaus/nova", "bauhaus/streak", "bauhaus/dizzy"];
    assert.deepEqual(await docsPage.evalJson(teamFaces), original);
    await docsPage.evalJson(`document.querySelector(".wf-team-add").click()`);
    await docsPage.waitFor(`${teamFaces}.length === 4`, "Leo to join the team");
    assert.deepEqual(await docsPage.evalJson(teamFaces), [...original, "bauhaus/clover"]);
    await docsPage.evalJson(`document.querySelector('.wf-team-demo [role="switch"]').click()`);
    await docsPage.waitFor(`${teamFaces}[3] === "bauhaus/dizzy"`, "Leo to get Mia's original face");
    assert.deepEqual(await docsPage.evalJson(teamFaces), [...original.slice(0, 2), "bauhaus/clover", "bauhaus/dizzy"]);
    assert.deepEqual(docsPage.errors, []);
  } finally {
    await docsPage.dispose();
  }

  // 1. Fresh session starts with existing defaults
  const session = await openSessionPage(browser.cdp, `${baseUrl}/library`);
  try {
    const initial = await session.evalJson(`({
      hasPlayground: Boolean(document.querySelector("#try-a-name, #wf-lib-name-input, .wf-docs-try")),
      links: [...document.querySelectorAll(".wf-docs-toc-link")].map(link => link.hash.slice(1)),
      packs: [...document.querySelectorAll("[data-pack-section]")].map(section => section.dataset.packSection),
      checkedShape: document.querySelector(".wf-lib-shape-pill[aria-checked=true]")?.ariaLabel,
      cards: [...document.querySelectorAll("[data-avatar-card]")].map(card => card.dataset.avatarCard),
    })`);
    assert.equal(initial.hasPlayground, false);
    assert.deepEqual(initial.links, initial.packs);
    assert.equal(initial.checkedShape, "Auto (native silhouettes)");
    assert.deepEqual(initial.cards, initial.packs.flatMap(pack =>
      catalog.filter(item => item.pack === pack).map(item => item.id)), "Preserve catalog order within each pack");
    assert.equal(initial.cards.length, catalog.length);

    // Inspect the actual HTML sent to this browser, before React can correct a wrong shape.
    await session.evalJson(`document.querySelector('[role="radio"][aria-label="Square"]').click()`);
    await session.waitFor(
      `document.querySelector('[data-avatar-card] svg')?.dataset.wfShape === "square"`,
      "Square selection"
    );
    const firstRender = await session.evalJson(`(async () => {
      async function readPage(path) {
        const response = await fetch(path);
        if (!response.ok) throw new Error(path + " returned " + response.status);
        return new DOMParser().parseFromString(await response.text(), "text/html");
      }
      const library = await readPage("/library");
      const docs = await readPage("/docs");
      const shared = await readPage("/library?shape=squircle");
      return {
        dock: library.querySelector('.wf-lib-shape-pill[aria-checked="true"]')?.ariaLabel,
        grid: [...new Set([...library.querySelectorAll("[data-avatar-card] svg[data-wf-id]")].map(svg => svg.dataset.wfShape))],
        download: library.querySelector("[data-avatar-card] a[download]")?.getAttribute("href"),
        docs: docs.querySelector('[aria-labelledby="usage"] svg[data-wf-id]')?.dataset.wfShape,
        shared: shared.querySelector("[data-avatar-card] svg")?.dataset.wfShape,
      };
    })()`);
    assert.equal(firstRender.dock, "Square");
    assert.deepEqual(firstRender.grid, ["square"]);
    assert.match(firstRender.download, /[?&]shape=square(?:&|$)/);
    assert.equal(firstRender.docs, "square");
    assert.equal(firstRender.shared, "squircle", "A shared link overrides the saved shape");
    await checkSquareRefresh(browser.cdp, session);
    // Simulate a tab that predates the cookie or another tab changing its preference.
    await session.evalJson(`document.cookie = ["wf_library", "; Path=/; Max-Age=0"].join("=")`);
    await checkSquareRefresh(browser.cdp, session);

    // 2. Configure Circle in the Library before opening Docs.
    await session.evalJson(`document.querySelector('[role="radio"][aria-label="Circle"]').click()`);
    await session.waitFor(`document.querySelector("[data-avatar-card] svg")?.dataset.wfShape === "circle"`, "Circle selection");

    const urlBeforeNav = await session.evalJson("window.location.href");
    assert.equal(new URL(urlBeforeNav).pathname, "/library");
    assert.equal(new URL(urlBeforeNav).search, "");
    assert.equal(new URL(urlBeforeNav).hash, "");
    assert.ok(!urlBeforeNav.includes(configuredName), "Name must not appear in Library URL");

    // Changing shapes should never warm unrelated checkout routes.
    const startup = await session.evalJson(`(async () => {
      await document.fonts.ready;
      const resources = performance.getEntriesByType("resource");
      return {
        fontBytes: resources.filter((r) => r.name.endsWith(".woff2")).reduce((sum, r) => sum + r.encodedBodySize, 0),
        checkouts: resources.filter((r) => new URL(r.name).pathname.startsWith("/sponsor/checkout/")).length,
      };
    })()`);
    assert.equal(startup.checkouts, 0, "Library should only prefetch checkouts on intent");
    assert.ok(startup.fontBytes <= 100 * 1024, "Initial font transfer exceeded 100 KiB");

    // 3. Navigate to Docs in the same tab
    await session.evalJson(`(() => {
      const docsLink = document.querySelector("a.wf-nav-tab[href='/docs']");
      if (!docsLink) throw new Error("Docs nav link not found");
      docsLink.click();
    })()`);

    await session.waitFor(
      `window.location.pathname === "/docs" && document.querySelector("h1")?.textContent?.trim() === "Docs"`,
      "Docs page to render"
    );

    await session.waitFor(`document.querySelector("#wf-docs-name-input")?.value === "Maria Mitchell"
      && document.querySelector(".wf-lineup-pick[aria-pressed=true] svg")?.dataset.wfPack === "blocks"`,
      "Docs playground defaults");
    assert.ok(await session.evalJson(`Boolean(document.querySelector(".wf-docs-try .wf-pack-sponsor-link"))`));
    await session.evalJson(`(() => {
      const input = document.querySelector("#wf-docs-name-input");
      input.focus();
      input.setSelectionRange(0, input.value.length);
    })()`);
    await browser.cdp.send(
      "Input.dispatchKeyEvent",
      { type: "keyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 },
      session.sessionId
    );
    await browser.cdp.send(
      "Input.dispatchKeyEvent",
      { type: "keyUp", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 },
      session.sessionId
    );
    await browser.cdp.send(
      "Input.insertText",
      { text: configuredName },
      session.sessionId
    );
    await session.evalJson(`document.querySelector('.wf-lineup-pick:has(svg[data-wf-pack="profiles"])').click()`);
    const docsUrl = await session.evalJson("window.location.href");
    assert.ok(!docsUrl.includes(configuredName), "Name must not appear in Docs URL");

    await session.waitFor(
      `document.querySelector("#wf-docs-name-input")?.value === ${JSON.stringify(configuredName)}
        && document.querySelector('.wf-lineup-pick[aria-pressed="true"] svg')?.dataset.wfId === "${expectedAvatar.id}"
        && document.querySelector('[aria-labelledby="usage"] svg[data-wf-id]')?.dataset.wfShape === "circle"`,
      "Docs to update the name and pack and inherit the Library shape"
    );
    assert.equal(await copyCode(session, ".wf-docs-try .wf-code-copy"), `${expectedImport}\n\n${expectedJsx}`);
    const usage = await copyCode(session, '[aria-labelledby="usage"] .wf-code-copy');
    assert.ok(usage.startsWith(expectedImport) && usage.includes(expectedJsx));
    const group = await copyCode(session, '[aria-labelledby="avatar-group"] .wf-code-copy');
    assert.ok(group.startsWith('import { BlotsAvatarGroup } from "@winkfold/avatars/blots";'));
    assert.ok(group.includes("<BlotsAvatarGroup") && !group.includes("variant="));
    const extraMembers = await session.evalJson(`(async () => {
      const stack = document.querySelector(".wf-docs-stack");
      const trigger = stack.querySelector("[data-wf-overflow-btn]");
      const row = document.getElementById(trigger.getAttribute("aria-controls"));
      const initial = [...row.children].map(child => child.firstElementChild.dataset.wfId);
      const left = trigger.getBoundingClientRect().left;
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      await new Promise(requestAnimationFrame);
      const extra = [...row.querySelectorAll("[data-wf-extra]")];
      const slides = extra[0].getAnimations();
      await Promise.all(slides.map(animation => animation.finished));
      const names = extra.map(member => member.firstElementChild.getAttribute("aria-label"));
      const sameRow = [...row.children].every(member => member.offsetTop === row.firstElementChild.offsetTop);
      const stable = initial.every((id, i) => row.children[i].firstElementChild.dataset.wfId === id);
      const moved = trigger.getBoundingClientRect().left > left && trigger.ariaExpanded === "true";
      extra[1].dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
      const tip = stack.querySelector('[role="tooltip"][data-show]');
      const above = tip?.getBoundingClientRect().bottom < extra[1].getBoundingClientRect().top;
      extra[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await new Promise(requestAnimationFrame);
      return [initial.length, names, sameRow, stable, moved, slides.length > 0, tip?.textContent, above,
        trigger.ariaExpanded === "false", document.activeElement === trigger];
    })()`);
    assert.deepEqual(extraMembers, [4, ["Kit", "Theo", "Grace"], true, true, true, true, "Theo", true, true, true]);
    await session.waitFor(`document.querySelectorAll(".wf-docs-stack [data-wf-member]").length === 4`,
      "expanded avatars to leave the row after Escape");
    const docsImage = new URL(await session.evalJson(`document.querySelector(".wf-docs-live-img").src`));
    assert.equal(docsImage.searchParams.get("avatar"), expectedAvatar.id);
    assert.equal(await session.evalJson(`document.querySelector(".wf-docs-live-img").alt`), configuredName);
    assert.ok((await session.evalJson(`document.querySelector('[aria-labelledby="server-api"] .wf-code-body').textContent`))
      .includes(`alt="${configuredHtmlName}"`));
    assert.ok(!docsImage.searchParams.has("name"), "Live Docs image requests should not expose typed names");

    await session.waitFor(
      `document.querySelector('#season .wf-docs-seasons button svg')?.dataset.wfSeason === "${resolveSeason("auto")}"`,
      "Automatic edition after hydration"
    );
    const editions = await session.evalJson(`[...document.querySelectorAll('#season .wf-docs-seasons button svg[data-wf-id]')]
      .map(svg => [svg.dataset.wfId, svg.dataset.wfSeason])`);
    assert.deepEqual(editions, [resolveSeason("auto"), "spring", "summer", "autumn", "winter"]
      .map(season => [expectedAvatar.id, season]));
    await session.evalJson(`document.querySelector('#season .wf-docs-seasons button:last-child').click()`);
    await session.waitFor(
      `document.querySelector('#season .wf-code-body')?.textContent.includes('season="winter"')`,
      "Pinned season in the copyable example"
    );

    // The edges of the rounded rows extend beyond the Docs text column.
    for (const selector of [".wf-docs-row", ".wf-docs-faq-item summary"]) {
      await session.waitFor(`(() => {
        const row = document.querySelector("${selector}");
        row.scrollIntoView({ block: "center", behavior: "instant" });
        const rect = row.getBoundingClientRect();
        return [rect.left + 4, rect.right - 4].every(x =>
          row.contains(document.elementFromPoint(x, rect.top + rect.height / 2)));
      })()`, `both edges of ${selector} to be visible and clickable`);
    }

    // 4. Use browser Back to return to Library
    const history = await browser.cdp.send("Page.getNavigationHistory", {}, session.sessionId);
    assert.ok(history.currentIndex > 0, "Expected browser Back entry in navigation history");
    const previousEntry = history.entries[history.currentIndex - 1];
    await browser.cdp.send(
      "Page.navigateToHistoryEntry",
      { entryId: previousEntry.id },
      session.sessionId
    );

    await session.waitFor(
      `window.location.pathname === "/library" && document.querySelector("[data-avatar-card] svg")?.dataset.wfShape === "circle"`,
      "Library page to return after browser Back"
    );

    // 5. Verify restored controls, visible avatar, copied JSX, and SVG download
    const copiedJsx = await copyCardJsx(session, expectedAvatar.id);
    await session.waitFor(`document.querySelector('[data-avatar-card="${expectedAvatar.id}"]')?.dataset.copied === "true"`,
      "the copied avatar card to show feedback");
    const restored = await session.evalJson(`(() => {
      const card = document.querySelector('[data-avatar-card="${expectedAvatar.id}"]');
      const activeSvg = card.querySelector(".wf-lib-card-stage svg");
      const svgDownloadLink = card.querySelector("a[download]");
      const localStorageDump = JSON.stringify(Object.entries(localStorage));

      return {
        url: window.location.href,
        hasPlayground: Boolean(document.querySelector(".wf-docs-try")),
        visibleAvatarId: activeSvg?.getAttribute("data-wf-id"),
        visibleAvatarPack: activeSvg?.getAttribute("data-wf-pack"),
        visibleAvatarShape: activeSvg?.getAttribute("data-wf-shape"),
        visibleAvatarHasCircleClip: Boolean(activeSvg?.querySelector("clipPath circle")),
        checkedShape: document.querySelector("[role='radio'][aria-checked='true']")?.getAttribute("aria-label"),
        shapeDockLabel: document.querySelector('.wf-lib-shape-pill[aria-checked="true"]')?.textContent?.trim(),
        svgDownloadHref: svgDownloadLink?.getAttribute("href"),
        svgDownloadTitle: svgDownloadLink?.getAttribute("title"),
        hasDownloadAttr: svgDownloadLink?.hasAttribute("download"),
        localStorageDump,
      };
    })()`);

    assert.equal(new URL(restored.url).pathname, "/library");
    assert.equal(new URL(restored.url).search, "");
    assert.equal(new URL(restored.url).hash, "");
    assert.ok(!restored.url.includes(configuredName), "Restored URL must not contain name");
    assert.ok(!restored.localStorageDump.includes(configuredName), "Name must not be stored in localStorage");
    assert.ok(!(await session.evalJson("decodeURIComponent(document.cookie)")).includes(configuredName),
      "Typed names must stay out of cookies");

    // Restored controls
    assert.equal(restored.hasPlayground, false);
    assert.equal(restored.checkedShape, "Circle");
    assert.equal(restored.shapeDockLabel, "Circle");

    // Visible avatar
    assert.equal(restored.visibleAvatarId, expectedAvatar.id);
    assert.equal(restored.visibleAvatarPack, configuredPack);
    assert.equal(restored.visibleAvatarShape, configuredShape);
    assert.equal(restored.visibleAvatarHasCircleClip, true);

    // Copied JSX
    assert.equal(copiedJsx, `<Avatar avatar="${expectedAvatar.id}" shape="${configuredShape}" interactive />`);

    // SVG download link & actual SVG response
    assert.equal(restored.hasDownloadAttr, true);
    assert.equal(restored.svgDownloadTitle, `Download ${expectedAvatar.name} SVG`);
    const expectedSvgHref = `/api/avatar?avatar=${encodeURIComponent(expectedAvatar.id)}&size=128&motion=auto&download=1&shape=${configuredShape}`;
    assert.equal(restored.svgDownloadHref, expectedSvgHref);
    assert.ok(
      !restored.svgDownloadHref.includes(configuredName),
      "SVG download URL must not leak raw name input"
    );

    const svgResponse = await fetch(`${baseUrl}${restored.svgDownloadHref}`);
    assert.equal(svgResponse.status, 200);
    assert.match(svgResponse.headers.get("content-type") || "", /^image\/svg\+xml/);
    assert.equal(
      svgResponse.headers.get("content-disposition"),
      `attachment; filename="winkfold-${configuredPack}-${expectedAvatar.slug}-${configuredShape}.svg"`
    );
    const svgBody = await svgResponse.text();
    assert.ok(svgBody.startsWith("<svg "), "Downloaded asset must be an SVG");
    assert.ok(svgBody.includes(`data-wf-id="${expectedAvatar.id}"`));
    assert.ok(svgBody.includes(`data-wf-pack="${configuredPack}"`));
    assert.ok(svgBody.includes(`data-wf-shape="${configuredShape}"`));
    assert.ok(svgBody.includes('<circle cx="60" cy="60" r="52"/>'));

    // A restored page needs the current session even if its module stayed in memory.
    await session.evalJson(`(() => {
      sessionStorage.setItem("winkfold:library:v1", JSON.stringify({ rawName: "Restored", shape: "square" }));
      dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    })()`);
    await session.waitFor(
      `document.querySelector("[data-avatar-card] svg")?.dataset.wfShape === "square"
        && document.querySelector("[role='radio'][aria-label='Square']").ariaChecked === "true"`,
      "restored display settings"
    );

    // Simulate a blocked write with a stale but readable session still on disk.
    await session.evalJson(`(() => {
      Storage.prototype.setItem = () => { throw new DOMException("Storage full", "QuotaExceededError"); };
      document.querySelector("[role='radio'][aria-label='Circle']").click();
    })()`);
    await session.waitFor(
      `document.querySelector("[role='radio'][aria-label='Circle']").ariaChecked === "true"
        && document.querySelector("[data-avatar-card] svg")?.dataset.wfShape === "circle"`,
      "in-memory edits after a failed storage write"
    );

    assert.deepEqual(session.errors, [], `Unexpected console/page errors: ${session.errors.join("; ")}`);
  } finally {
    await session.dispose();
  }

  // 6. A fresh session must still start with the existing defaults
  const freshSession = await openSessionPage(browser.cdp, `${baseUrl}/library`);
  try {
    const fresh = await freshSession.evalJson(`(() => ({
      checkedShape: document.querySelector("[role='radio'][aria-checked='true']")?.getAttribute("aria-label"),
      librarySession: window.sessionStorage.getItem("winkfold:library:v1"),
    }))()`);

    assert.equal(fresh.checkedShape, "Auto (native silhouettes)");
    assert.equal(fresh.librarySession, null);

    // Links generated by the former Library playground still override saved preferences.
    await freshSession.waitFor(`!document.querySelector("main > script:not([type])")`, "Library hydration");
    await freshSession.evalJson(`(() => {
      sessionStorage.setItem("winkfold:library:v1", JSON.stringify({
        rawName: "Previous", pack: "pixels", shape: "square", palette: "vivid",
      }));
      document.cookie = "wf_library=square.vivid.pixels; Path=/";
    })()`);
    const shareLink = `${baseUrl}/library?name=Maria+Mitchell&pack=blocks&shape=auto&palette=default`;
    await browser.cdp.send("Page.navigate", { url: shareLink }, freshSession.sessionId);
    await freshSession.waitFor(
      `!location.search && !sessionStorage.getItem("winkfold:library:v1")
        && document.querySelector("[data-avatar-card] svg")?.dataset.wfShape === "auto"`,
      "shared defaults to replace saved preferences"
    );

    const bannerFits = await freshSession.evalJson(`(() => {
      const block = document.querySelector(".wf-sponsor-block").cloneNode(true);
      block.style.width = "200px";
      document.body.appendChild(block);
      const name = block.querySelector(".wf-sponsor-banner-copy span");
      const arrow = block.querySelector(".wf-sponsor-badge-arrow");
      name.textContent = "W".repeat(100);
      const fits = ["wf-sponsor-badge-name", "wf-sponsor-badge-dotted"].every(className => {
        name.className = className;
        return name.scrollWidth > name.clientWidth && getComputedStyle(name).textOverflow === "ellipsis"
          && name.getBoundingClientRect().right <= arrow.getBoundingClientRect().left
          && arrow.getBoundingClientRect().right <= block.getBoundingClientRect().right + 1;
      });
      block.remove();
      return fits;
    })()`);
    assert.ok(bannerFits, "Long sponsor and placeholder names must leave the arrow visible");

    // Click as soon as the browser parses the dock, before the client bundle runs.
    await browser.cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `
        const observer = new MutationObserver(() => {
          const square = document.querySelector('.wf-lib-shape-pill[aria-label="Square"]');
          if (!square) return;
          observer.disconnect();
          window.clickedDuringStartup = Boolean(document.querySelector("main > script:not([type])"));
          document.querySelector('.wf-lib-shape-pill[aria-label="Circle"]').click();
          square.click();
        });
        observer.observe(document, { childList: true, subtree: true });
      `,
    }, freshSession.sessionId);
    await browser.cdp.send("Page.navigate", { url: `${baseUrl}/library?shape=squircle` }, freshSession.sessionId);
    await freshSession.waitFor(
      `window.clickedDuringStartup && document.querySelector('[data-avatar-card] svg')?.dataset.wfShape === "square"`,
      "the last early click to override the URL shape"
    );
    assert.deepEqual(freshSession.errors, [], `Unexpected fresh-session errors: ${freshSession.errors.join("; ")}`);
  } finally {
    await freshSession.dispose();
  }

  const fruits = await openSessionPage(browser.cdp, `${baseUrl}/library/fruits`);
  try {
    const kiwi = `document.querySelector('.wf-lib-grid svg[data-wf-id="fruits/kiwi"]')`;
    await fruits.waitFor(`!document.querySelector("main > script:not([type])") && ${kiwi}?.tabIndex === 0`, "interactive fruit cards");
    for (const shape of ["auto", "square", "circle", "squircle"]) {
      if (shape !== "auto") {
        const label = shape[0].toUpperCase() + shape.slice(1);
        await fruits.evalJson(`document.querySelector('.wf-lib-shape-pill[aria-label="${label}"]').click()`);
      }
      await fruits.waitFor(`document.querySelectorAll('.wf-lib-grid svg[data-wf-pack="fruits"][data-wf-shape="${shape}"][data-wf-interactive="true"]').length === 20`, `${shape} previews`);
      const result = await fruits.evalJson(`(() => {
        const avatar = ${kiwi};
        const rect = avatar.getBoundingClientRect();
        avatar.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: rect.right - 2, clientY: rect.top }));
        const tilt = parseFloat(avatar.style.getPropertyValue("--wf-tilt"));
        avatar.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }));
        const keyboard = avatar.dataset.wfPop === "true";
        avatar.removeAttribute("data-wf-pop");
        avatar.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        return { tilt, keyboard, pop: avatar.dataset.wfPop, layers: avatar.querySelectorAll("image").length,
          href: avatar.closest("li").querySelector("a[download]").href };
      })()`);
      assert.ok(result.tilt > 0 && result.keyboard && result.pop === "true" && result.layers > 1, `${shape} interaction`);
      assert.equal(new URL(result.href).searchParams.get("shape") ?? "auto", shape);
      const response = await fetch(result.href);
      assert.ok(response.ok);
      const download = await response.text();
      assert.ok(download.includes("data:image/webp;base64,") && download.includes("@keyframes"));
    }
    await browser.cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    }, fruits.sessionId);
    assert.equal(await fruits.evalJson(`(() => {
      const avatar = ${kiwi};
      avatar.focus();
      avatar.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      return avatar.getAnimations({ subtree: true }).length;
    })()`), 0, "Fruits respects reduced motion");
    assert.deepEqual(fruits.errors, []);
  } finally {
    await fruits.dispose();
  }

  const fruitLink = await openSessionPage(browser.cdp, `${baseUrl}/library#avatar-fruits-kiwi`);
  try {
    await fruitLink.waitFor(`Boolean(document.querySelector('.wf-inspector-hero svg[data-wf-id="fruits/kiwi"] image'))`, "linked Kiwi inspector");
    const snippet = await copyCode(fruitLink, ".wf-inspector-code-tray .wf-code-copy");
    assert.ok(snippet.includes("@winkfold/avatars/fruits/kiwi") && !snippet.includes("avatar="));
    const { renderFruitsSvg } = await import("@winkfold/avatars/fruits/server");
    const copied = await copyCode(fruitLink, ".wf-inspector-primary-btn");
    const textures = svg => svg.match(/data:image\/webp;base64,[^"]+/g);
    assert.deepEqual(textures(copied), textures(renderFruitsSvg({ avatar: "fruits/kiwi" })), "Copy the full Kiwi textures");
    await fruitLink.evalJson(`document.querySelector('.wf-inspector-browse [aria-label="Next avatar"]').click()`);
    await fruitLink.waitFor(`Boolean(document.querySelector('.wf-inspector-hero svg[data-wf-id="fruits/orange"] image'))`, "inspect the next fruit");
    assert.ok(await fruitLink.evalJson(`Boolean(document.querySelector(".wf-inspector-color-swatch image"))`));
    assert.deepEqual(fruitLink.errors, []);
  } finally {
    await fruitLink.dispose();
  }

  // 7. Favicon, public API CORS, and XML 1.0 control sanitization
  for (const method of ["GET", "HEAD"]) {
    const favicon = await fetch(`${baseUrl}/favicon.ico`, { method });
    assert.equal(favicon.status, 200, `${method} /favicon.ico`);
    assert.match(favicon.headers.get("content-type") ?? "", /image\/(x-icon|vnd\.microsoft\.icon)/i);
    if (method === "GET") {
      const bytes = Buffer.from(await favicon.arrayBuffer());
      assert.ok(bytes.length > 22 && bytes.readUInt16LE(0) === 0 && bytes.readUInt16LE(2) === 1, "valid ICO header");
    }
  }

  for (const path of ["/api/avatar?name=Ada", "/api/avatars", "/api/avatars/zip?pack=blocks"]) {
    for (const method of ["GET", "HEAD"]) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 200, `${method} ${path}`);
      assert.equal(res.headers.get("access-control-allow-origin"), "*");
      if (method === "GET") await res.arrayBuffer();
    }
    const preflight = await fetch(`${baseUrl}${path}`, { method: "OPTIONS", headers: { Origin: "https://example.com", "Access-Control-Request-Method": "GET" } });
    assert.equal(preflight.status, 204, `OPTIONS ${path}`);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
    assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /If-None-Match/i);
  }
  for (const path of ["/api/avatar?season=other", "/api/avatars/zip?pack=blocks&season=other"]) {
    const res = await fetch(`${baseUrl}${path}`);
    assert.equal(res.status, 400, path);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
  }

  for (const query of ["name=%00abc", "name=a%1Fb", "name=a%0Bb", "name=a%EF%BF%BFb", "name=x&title=a%00b"]) {
    const res = await fetch(`${baseUrl}/api/avatar?${query}&motion=off`);
    assert.equal(res.status, 200, query);
    assert.match(res.headers.get("content-type") ?? "", /image\/svg\+xml/);
    const svg = await res.text();
    assert.ok(svg.includes("<svg ") && svg.includes("</svg>") && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(svg), query);
  }

  // 8. Verify PNG endpoint, palette-aware ZIP, palette UI, and Avatar Inspector modal
  const pngRes = await fetch(`${baseUrl}/api/avatar?avatar=blocks/bright-eyed&shape=circle&size=128&format=png`);
  assert.equal(pngRes.status, 200);
  assert.equal(pngRes.headers.get("content-type"), "image/png");
  assert.ok(pngRes.headers.get("etag"), "Expected ETag header on PNG response");
  const pngBytes = new Uint8Array(await pngRes.arrayBuffer());
  assert.deepEqual([...pngBytes.slice(0, 4)], [137, 80, 78, 71], "Invalid PNG header magic bytes");

  {
    const pack = "bauhaus";
    for (const shape of ["auto", "circle", "squircle", "square"]) {
      const response = await fetch(`${baseUrl}/api/avatar?variant=${pack}&name=Ada&shape=${shape}`);
      assert.equal(response.status, 200);
      const svg = await response.text();
      assert.ok(svg.includes(`data-wf-pack="${pack}"`) && svg.includes(`data-wf-shape="${shape}"`));
      const { color, inkColor } = resolveAvatar({ name: "Ada", variant: pack, shape });
      assert.ok(svg.includes(`fill="${color}"`));
      if (shape !== "auto") assert.ok(svg.includes(`fill="${inkColor}"`) && svg.includes('-surface"') && svg.includes('-cut-1"'));
    }
    const portrait = await fetch(`${baseUrl}/api/avatar?variant=${pack}&name=Ada&shape=circle&size=32&format=png`);
    assert.equal(portrait.status, 200);
    const png = Buffer.from(await portrait.arrayBuffer());
    assert.equal(png.readUInt32BE(16), 32);
    assert.equal(png.readUInt32BE(20), 32);
    const zip = await fetch(`${baseUrl}/api/avatars/zip?pack=${pack}&shape=squircle`);
    assert.equal(zip.status, 200);
    const bytes = Buffer.from(await zip.arrayBuffer());
    assert.equal(bytes.readUInt16LE(bytes.length - 12), 50, pack);
  }
  for (const pack of new Set(ALL_AVATARS.map(item => item.pack))) {
    const byVariant = await (await fetch(`${baseUrl}/api/avatar?variant=${pack}&name=Ada`)).text();
    assert.ok(byVariant.includes(`data-wf-pack="${pack}"`), pack);
    for (const query of [`avatar=${pack}`, `avatar=%20${pack.toUpperCase()}%20`, `avatar=${pack}&variant=all`, `avatar=all&variant=${pack}`]) {
      const response = await fetch(`${baseUrl}/api/avatar?${query}&name=Ada`);
      assert.equal(await response.text(), byVariant, query);
    }
  }
  const blotsResponse = await fetch(`${baseUrl}/api/avatar?variant=blots&name=Ada`);
  assert.equal(blotsResponse.status, 200);
  assert.match(await blotsResponse.text(), /data-wf-pack="blots"/);
  for (const pack of new Set(ALL_AVATARS.map(item => item.pack))) {
    const byVariant = await (await fetch(`${baseUrl}/api/avatar?variant=${pack}&name=Ada`)).text();
    assert.ok(byVariant.includes(`data-wf-pack="${pack}"`), pack);
    for (const query of [`avatar=${pack}`, `avatar=%20${pack.toUpperCase()}%20`, `avatar=${pack}&variant=all`, `avatar=all&variant=${pack}`]) {
      const response = await fetch(`${baseUrl}/api/avatar?${query}&name=Ada`);
      assert.equal(await response.text(), byVariant, query);
    }
  }
  const blotsZip = await fetch(`${baseUrl}/api/avatars/zip?pack=blots`);
  assert.equal(blotsZip.status, 200);
  const blotsBytes = Buffer.from(await blotsZip.arrayBuffer());
  assert.equal(blotsBytes.readUInt16LE(blotsBytes.length - 12), 40, "Expected both editions of all 20 Blots");

  const sproutUrl = `${baseUrl}/api/avatar?avatar=pixels/sprout&season=`;
  const automatic = await fetch(sproutUrl + "auto");
  assert.match(automatic.headers.get("cache-control"), /no-cache/);
  assert.match(await automatic.text(), new RegExp(`data-wf-season="${resolveSeason("auto")}"`));
  const pinned = await fetch(sproutUrl + "winter");
  assert.match(pinned.headers.get("cache-control"), /immutable/);
  assert.match(await pinned.text(), /data-wf-season="winter"/);
  const spring = await fetch(sproutUrl + "spring");
  assert.notEqual(spring.headers.get("etag"), pinned.headers.get("etag"));
  assert.match(await spring.text(), /data-wf-season="spring"/);
  assert.equal((await fetch(sproutUrl + "other")).status, 400);
  const summerPng = await fetch(sproutUrl + "summer&format=png");
  const winterPng = await fetch(sproutUrl + "winter&format=png");
  assert.equal(summerPng.status, 200);
  assert.equal(winterPng.status, 200);
  assert.notEqual(summerPng.headers.get("etag"), winterPng.headers.get("etag"));
  const seasonalZip = await fetch(`${baseUrl}/api/avatars/zip?pack=stamps&season=auto`);
  assert.equal(seasonalZip.status, 200);
  assert.match(seasonalZip.headers.get("cache-control"), /no-cache/);
  assert.ok(seasonalZip.headers.get("content-disposition").includes(`stamps-${resolveSeason("auto")}.zip`));

  const zipRes = await fetch(`${baseUrl}/api/avatars/zip?pack=blocks&shape=circle&palette=vivid`);
  assert.equal(zipRes.status, 200);
  assert.equal(zipRes.headers.get("content-type"), "application/zip");
  assert.match(
    zipRes.headers.get("content-disposition") || "",
    /winkfold-blocks-vivid-circle.zip/
  );

  const featureSession = await openSessionPage(browser.cdp, `${baseUrl}/library?pack=bloom`);
  try {
    await featureSession.waitFor(
      `!location.search && !document.querySelector("main > script:not([type])")`,
      "the Bloom preset to hydrate before checking animation handlers"
    );
    await browser.cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
    }, featureSession.sessionId);
    const feedback = await featureSession.evalJson(`(() => {
      const zip = document.querySelector(".wf-lib-zip-btn");
      zip.addEventListener("click", event => event.preventDefault());
      zip.click();
      zip.click();
      return [...zip.querySelectorAll("path")].map(path => path.getAnimations().length);
    })()`);
    assert.deepEqual(feedback, [1, 1], "Each download path moves once, even on repeat");
    const bloomCardSelector = '[data-avatar-card="bloom/chuckle"]';
    const bloomCard = `document.querySelector(${JSON.stringify(bloomCardSelector)})`;
    const bloomFill = `${bloomCard}?.querySelector('svg rect[fill^="#"]')?.getAttribute('fill')`;
    const defaultBloomFill = await featureSession.evalJson(bloomFill);
    const vividBloomFill = resolveAvatar({ avatar: "bloom/chuckle", name: "Chuckle", colors: "vivid" }).color;
    assert.notEqual(defaultBloomFill, vividBloomFill);

    await featureSession.evalJson(`(() => {
      const trigger = document.querySelector(".wf-lib-palette-trigger");
      if (!trigger) throw new Error("Dock palette trigger not found");
      trigger.click();
    })()`);

    await featureSession.waitFor(
      `Boolean(document.querySelector(".wf-lib-palette-popover"))`,
      "Dock palette popover to open"
    );

    const presetNames = await featureSession.evalJson(
      `[...document.querySelectorAll(".wf-lib-palette-option")].map(button => button.textContent.trim())`
    );
    assert.equal(presetNames.length, 16);
    for (const preset of ["tonal", "balanced", "vibrant", "cobalt", "fig", "berry", "emerald", "cherry", "sage"]) {
      const index = presetNames.indexOf(preset);
      assert.ok(index >= 0, `Missing ${preset} preset`);
      await featureSession.evalJson(`document.querySelectorAll(".wf-lib-palette-option")[${index}].click()`);
      await featureSession.waitFor(
        `document.querySelector(".wf-lib-palette-trigger-label").textContent.trim() === "${preset}"`,
        `${preset} selected`
      );
      const code = await copyCardJsx(featureSession, "bloom/chuckle");
      const colors = JSON.parse(code.match(/colors=\{(\[.*?\])\}/)?.[1] ?? "null");
      assert.equal(new Set(colors).size, 6, "The snippet must work without new npm preset names");
      const expected = resolveAvatar({ avatar: "bloom/chuckle", name: "Chuckle", colors }).color;
      assert.equal(await featureSession.evalJson(bloomFill), expected);
      const svgUrl = await featureSession.evalJson(`${bloomCard}.querySelector("a[download]").href`);
      assert.equal(new URL(svgUrl).searchParams.get("palette"), preset);
      const svg = await fetch(svgUrl);
      assert.ok(svg.ok && (await svg.text()).includes(`fill="${expected}"`), `${preset} SVG matches the preview`);
    }

    await featureSession.evalJson(`(() => {
      const vividBtn = [...document.querySelectorAll(".wf-lib-palette-option")]
        .find((el) => el.textContent?.trim() === "vivid");
      if (!vividBtn) throw new Error("Vivid palette option not found");
      vividBtn.click();
    })()`);

    await featureSession.waitFor(
      `${bloomFill} === "${vividBloomFill}"`,
      "Vivid palette to update Bloom artwork"
    );
    const bloomExports = await featureSession.evalJson(`({
      svg: ${bloomCard}.querySelector("a[download]").href,
      zip: document.querySelector('section[aria-labelledby="bloom"] a[download]').href,
    })`);
    const [bloomSvgRes, bloomZipRes] = await Promise.all([
      fetch(bloomExports.svg),
      fetch(bloomExports.zip),
    ]);
    assert.equal(bloomSvgRes.status, 200);
    assert.ok((await bloomSvgRes.text()).includes(`fill="${vividBloomFill}"`));
    assert.equal(bloomZipRes.status, 200);
    assert.match(bloomZipRes.headers.get("content-disposition") || "", /winkfold-bloom-vivid\.zip/);
    await bloomZipRes.arrayBuffer();
    await checkPlanets(featureSession);

    const inspectActionCount = await featureSession.evalJson(`(() => {
      return [...document.querySelectorAll(".wf-lib-mini-link")]
        .filter((el) => el.textContent?.trim().toLowerCase() === "inspect")
        .length;
    })()`);
    assert.equal(inspectActionCount, 0, "Inspect button should be removed");

    await featureSession.evalJson(`(() => {
      const avatarTrigger = ${bloomCard}.querySelector(".wf-lib-avatar-trigger");
      if (!avatarTrigger) throw new Error("Bloom avatar click trigger not found");
      avatarTrigger.focus();
      avatarTrigger.click();
    })()`);

    await featureSession.waitFor(
      `Boolean(document.querySelector(".wf-inspector-panel[role='dialog']"))`,
      "Avatar Inspector dialog to open on clicking avatar"
    );
    assert.equal(await featureSession.evalJson("location.hash"), "#avatar-bloom-chuckle");

    const inspectorInfo = await featureSession.evalJson(`(() => {
      const tabs = [...document.querySelectorAll(".wf-inspector-tab")].map((el) => el.textContent?.trim());
      const primaryText = document.querySelector(".wf-inspector-primary-btn")?.textContent?.trim();
      const htmlTab = [...document.querySelectorAll(".wf-inspector-tab")].find((el) => el.textContent?.trim() === "HTML");
      htmlTab?.click();
      return {
        tabs,
        primaryText,
        codeAfterHtmlClick: document.querySelector(".wf-inspector-code")?.textContent || "",
      };
    })()`);
    assert.deepEqual(inspectorInfo.tabs, ["React", "RSC", "HTML", "JS", "URL"]);
    assert.equal(inspectorInfo.primaryText, "Copy SVG");

    await featureSession.waitFor(
      `(() => {
        const code = document.querySelector(".wf-inspector-code")?.textContent;
        return code?.includes("<winkfold-avatar") && code.includes('colors="vivid"');
      })()`,
      "Inspector HTML tab to show Bloom's Vivid palette"
    );
    const bloomInspectorColor = await featureSession.evalJson(
      `document.querySelector(".wf-inspector-color-swatch")?.textContent?.trim()`
    );
    assert.equal(bloomInspectorColor, vividBloomFill);
    const bloomPngHref = await featureSession.evalJson(
      `document.querySelector('.wf-inspector-actions a[href*="format=png"]').href`
    );
    const originalPngHref = new URL(bloomPngHref);
    originalPngHref.searchParams.delete("palette");
    const [vividPngRes, originalPngRes] = await Promise.all([
      fetch(bloomPngHref),
      fetch(originalPngHref),
    ]);
    assert.equal(vividPngRes.status, 200);
    assert.equal(originalPngRes.status, 200);
    assert.notEqual(vividPngRes.headers.get("etag"), originalPngRes.headers.get("etag"));
    await Promise.all([vividPngRes.arrayBuffer(), originalPngRes.arrayBuffer()]);

    const selectSeason = async (value) => {
      const radio = `document.querySelector('.wf-inspector-seasons input[value="${value}"]')`;
      await featureSession.evalJson(`${radio}.click()`);
      await featureSession.waitFor(`${radio}.checked`, `select ${value} in the inspector`);
    };
    const selectedEdition = `document.querySelector('.wf-inspector-hero svg[data-wf-interactive]').dataset.wfSeason`;
    const inspectorCode = `document.querySelector(".wf-inspector-code").textContent`;
    const toggleSeasons = async () => {
      await featureSession.evalJson(`document.querySelector(".wf-inspector-season-trigger").click()`);
    };
    const autoSeason = `document.querySelector('.wf-inspector-tools [role="switch"]')`;
    assert.equal(await featureSession.evalJson(`document.querySelectorAll(".wf-inspector-seasons").length`), 0);
    await toggleSeasons();
    assert.deepEqual(await featureSession.evalJson(`[...document.querySelectorAll(".wf-inspector-seasons input")].map(input => input.value)`),
      ["original", "spring", "summer", "autumn", "winter"]);
    assert.equal(await featureSession.evalJson(`${autoSeason}.checked`), false);
    assert.equal(await featureSession.evalJson(`document.querySelector(".wf-inspector-seasons :checked").value`), "original");
    assert.ok(!new URL(bloomPngHref).searchParams.has("season"));
    await selectSeason("spring");
    await toggleSeasons();
    const springPreview = await featureSession.evalJson(`({
      id: document.querySelector('.wf-inspector-hero svg[data-wf-interactive]').dataset.wfId,
      stage: [...document.querySelectorAll('.wf-inspector-stage svg[data-wf-id]')].every(svg => svg.dataset.wfSeason === "spring"),
      downloads: [...document.querySelectorAll('.wf-inspector-actions a[download]')].map(a => new URL(a.href).searchParams.get('season')),
    })`);
    assert.deepEqual(springPreview, { id: "bloom/chuckle", stage: true, downloads: ["spring", "spring"] });
    const seasonalPng = await fetch(await featureSession.evalJson(`document.querySelector('.wf-inspector-actions a[href*="format=png"]').href`));
    assert.equal(seasonalPng.status, 200);
    assert.notEqual(seasonalPng.headers.get("etag"), vividPngRes.headers.get("etag"));
    await seasonalPng.arrayBuffer();

    const liveSeason = resolveSeason("auto");
    await toggleSeasons();
    await featureSession.evalJson(`${autoSeason}.click()`);
    await featureSession.waitFor(`${autoSeason}.checked && ${selectedEdition} === "${liveSeason}"`, "Auto to preview the current season");
    assert.equal(await featureSession.evalJson(`document.querySelector('.wf-inspector-seasons [aria-current]').value`), liveSeason);
    for (const tab of ["React", "RSC", "JS", "URL", "HTML"]) {
      await featureSession.evalJson(`[...document.querySelectorAll(".wf-inspector-tab")].find(el => el.textContent === "${tab}").click()`);
      const snippet = await featureSession.evalJson(inspectorCode);
      if (tab === "React" || tab === "RSC") {
        const subpath = tab === "React" ? "bloom" : "server";
        assert.ok(snippet.startsWith(`import { BloomAvatar } from "@winkfold/avatars/${subpath}";`));
        assert.ok(snippet.includes('avatar="bloom/chuckle"') && snippet.includes('colors="vivid"'));
        assert.ok(!snippet.includes("PALETTES"), "Preset names must work across the Next.js client boundary");
        assert.equal(await copyCode(featureSession, ".wf-inspector-code-tray .wf-code-copy"), snippet);
      }
      if (tab === "URL") assert.equal(snippet.match(/season=auto/g)?.length, 2);
      else assert.ok(snippet.includes(tab === "JS" ? 'season: "auto"' : 'season="auto"'), `${tab} should preserve Auto`);
    }
    await featureSession.evalJson(`${autoSeason}.click()`);
    assert.equal(await featureSession.evalJson(`document.querySelector(".wf-inspector-seasons :checked").value`), liveSeason);
    assert.ok((await featureSession.evalJson(inspectorCode)).includes(`season="${liveSeason}"`));
    await featureSession.evalJson(`${autoSeason}.click()`);
    await selectSeason("original");
    assert.equal(await featureSession.evalJson(`${autoSeason}.checked`), false);
    assert.equal(await featureSession.evalJson(`!${selectedEdition} && !${inspectorCode}.includes('season=')`), true);
    assert.equal(await featureSession.evalJson(`document.querySelector('.wf-inspector-actions a[href*="format=png"]').href`), bloomPngHref);
    await selectSeason("winter");
    await toggleSeasons();
    const sizeFeedback = await featureSession.evalJson(`(async () => {
      document.querySelector('[aria-label="Use 24px in snippet"]').click();
      await new Promise(requestAnimationFrame);
      const chip = document.querySelector(".wf-inspector-size-flight");
      const code = document.querySelector(".wf-inspector-code");
      const landing = code.getAnimations({ subtree: true }).find(a => a.effect.target.textContent === '"24"');
      return [chip.textContent, chip.getAnimations().length > 0, Boolean(landing)];
    })()`);
    assert.deepEqual(sizeFeedback, ["24", true, true], "The selected size should travel to the HTML size value");
    const pinFeedback = await featureSession.evalJson(`(async () => {
      const button = document.querySelector(".wf-inspector-pin");
      const width = button.offsetWidth;
      button.click();
      const moving = button.querySelector("svg").getAnimations().length > 0;
      await new Promise(requestAnimationFrame);
      return [moving, button.ariaPressed, button.offsetWidth === width];
    })()`);
    assert.deepEqual(pinFeedback, [true, "true", true], "Pin feedback keeps the target stable");
    // Resolve a delayed clipboard write only after the user has browsed away.
    await featureSession.evalJson(`(() => {
      window.pendingCopies = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => new Promise((resolve, reject) => window.pendingCopies.push({ resolve, reject })) },
      });
      document.querySelector(".wf-inspector-primary-btn").click();
    })()`);
    const stripMotion = await featureSession.evalJson(`(async () => {
      const strip = document.querySelector(".wf-inspector-strip");
      const faces = strip.querySelectorAll("button:not([inert])");
      const next = faces[3];
      await Promise.all(document.querySelector(".wf-inspector-panel").getAnimations().map(a => a.finished));
      const center = faces[2].getBoundingClientRect().left;
      const arrow = document.querySelector('[aria-label="Next avatar"]');
      arrow.click();
      await new Promise(requestAnimationFrame);
      const arrows = [...document.querySelectorAll(".wf-inspector-arrow")];
      const arrowMoves = arrows.length === 2 && arrows.every(icon => icon.getAnimations({ subtree: true }).length > 0);
      const ringMoves = strip.querySelector(".wf-inspector-selection").getAnimations().length > 0;
      const slide = next.getAnimations().find(a => a.transitionProperty === "transform");
      await slide?.finished;
      const centered = Math.abs(next.getBoundingClientRect().left - center) < 1;
      return [faces.length, next.matches("[aria-current]"), Boolean(slide), centered, arrowMoves, ringMoves];
    })()`);
    assert.deepEqual(stripMotion, [5, true, true, true, true, true], "Both arrows, the selection ring and thumbnails should move together");
    await featureSession.waitFor(
      `document.querySelectorAll(".wf-inspector-hero svg[data-wf-id]").length === 2`,
      "pinned and selected previews to appear side by side"
    );
    const nextBloomId = await featureSession.evalJson(`document.querySelector('.wf-inspector-browse [aria-current] svg').dataset.wfId`);
    const dialogLink = await featureSession.evalJson("location.href");
    assert.equal(new URL(dialogLink).hash, `#avatar-${nextBloomId.replace("/", "-")}`);
    const recipient = await openSessionPage(browser.cdp, dialogLink);
    try {
      await recipient.waitFor(
        `document.querySelector('.wf-inspector-browse [aria-current] svg')?.dataset.wfId === ${JSON.stringify(nextBloomId)}`,
        "a shared link to open the browsed avatar in a fresh tab"
      );
      await recipient.evalJson(`document.querySelector(".wf-inspector-close").click()`);
      await recipient.waitFor(
        `location.pathname === "/library" && !location.hash && !document.querySelector(".wf-inspector-panel")`,
        "closing a shared dialog to stay in the library"
      );
      assert.deepEqual(recipient.errors, []);
    } finally {
      await recipient.dispose();
    }
    assert.match(nextBloomId, /^bloom\//);
    assert.notEqual(nextBloomId, "bloom/chuckle");
    const pinButton = `document.querySelector(".wf-inspector-tools button[aria-pressed]")`;
    assert.equal(await featureSession.evalJson(`${pinButton}.ariaPressed`), "false");
    const copyState = await featureSession.evalJson(`(async () => {
      const svg = document.querySelector(".wf-inspector-primary-btn");
      const id = document.querySelector(".wf-inspector-id-copy");
      const tick = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.pendingCopies.shift().resolve();
      await tick();
      const stale = svg.dataset.copied === "true";
      svg.click();
      const pendingRim = Boolean(svg.querySelector(".wf-inspector-rim"));
      id.click();
      const [older, newer] = window.pendingCopies;
      newer.resolve();
      await tick();
      older.reject(new Error("Delayed write failed"));
      await tick();
      const idCopied = id.dataset.copied === "true";
      svg.click();
      window.pendingCopies.pop().resolve();
      await tick();
      const rim = document.querySelector(".wf-inspector-rim");
      const rimOnSvg = rim?.parentElement === svg && document.querySelectorAll(".wf-inspector-rim").length === 1;
      delete navigator.clipboard;
      delete window.pendingCopies;
      return [stale, idCopied, pendingRim, rimOnSvg];
    })()`);
    assert.deepEqual(copyState, [false, true, false, true], "Only a completed, current SVG copy gets a rim sweep");

    const browsedCode = await featureSession.evalJson(`document.querySelector(".wf-inspector-code").textContent`);
    assert.ok(browsedCode.includes(`<winkfold-avatar avatar="${nextBloomId}"`));
    assert.ok(browsedCode.includes('colors="vivid"') && browsedCode.includes('size="24"'));
    await featureSession.evalJson(`document.querySelector(".wf-inspector-hero svg[data-wf-interactive]").focus()`);
    const arrow = (key) => browser.cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown", key, code: key, windowsVirtualKeyCode: key === "ArrowLeft" ? 37 : 39,
    }, featureSession.sessionId);
    await arrow("ArrowLeft");
    await featureSession.waitFor(
      `document.querySelector(".wf-inspector-title")?.textContent === "Chuckle"
        && document.querySelectorAll(".wf-inspector-hero svg[data-wf-id]").length === 1`,
      "ArrowLeft to return to the pinned avatar"
    );

    assert.equal(await featureSession.evalJson(`${pinButton}.ariaPressed`), "true");
    await arrow("ArrowRight");
    await featureSession.waitFor(
      `document.querySelector(".wf-inspector-panel").contains(document.activeElement) && ${pinButton}.ariaPressed === "false"`,
      "arrow browsing to keep focus inside the dialog"
    );
    await featureSession.evalJson(`${pinButton}.click()`);
    await featureSession.waitFor(`${pinButton}.ariaPressed === "true"`, "pin the new selection");

    await browser.cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    }, featureSession.sessionId);
    await featureSession.waitFor(
      `getComputedStyle(document.querySelector(".wf-inspector-pin svg")).transitionDuration === "0s"`,
      "reduced motion styles"
    );
    const styles = await featureSession.evalJson(`(() => {
      const size = document.querySelector('[aria-label="Use 48px in snippet"]');
      const preview = size.querySelector("svg");
      preview.focus();
      const previewOutline = getComputedStyle(preview).outlineStyle;
      size.focus();
      const buttonOutline = getComputedStyle(size).outlineStyle;
      const primary = document.querySelector(".wf-inspector-primary-btn");
      primary.focus();
      return {
        previewOutline, buttonOutline,
        outline: getComputedStyle(primary).outlineColor,
        foreground: getComputedStyle(document.querySelector(".wf-inspector-panel")).color,
        transitions: [...document.querySelectorAll(".wf-inspector-browse button, .wf-inspector-tools button")]
          .map(button => getComputedStyle(button).transitionProperty),
      };
    })()`);
    assert.equal(styles.previewOutline, "none", "The avatar itself must not draw a focus box");
    assert.equal(styles.buttonOutline, "solid", "The size button must still show keyboard focus");
    assert.equal(styles.outline, styles.foreground);
    assert.ok(styles.transitions.every(properties => !properties.includes("box-shadow") && !properties.includes("transform")));
    const reducedDownload = await featureSession.evalJson(`(() => {
      const zip = document.querySelector(".wf-lib-zip-btn");
      zip.click();
      return zip.querySelector("svg").getAnimations({ subtree: true }).length;
    })()`);
    assert.equal(reducedDownload, 0, "Download should respect reduced motion");
    await browser.cdp.send("Emulation.setEmulatedMedia", { features: [] }, featureSession.sessionId);

    // Open a different pack before the old close timer fires.
    await featureSession.evalJson(`(() => {
      document.querySelector(".wf-inspector-close").click();
      const opener = document.querySelector('[data-avatar-card="blocks/bright-eyed"] .wf-lib-avatar-trigger');
      opener.focus();
      opener.click();
    })()`);
    await featureSession.waitFor(
      `document.querySelector('.wf-inspector-hero svg[data-wf-interactive]')?.dataset.wfId === "blocks/bright-eyed"`,
      "fresh inspector during the close animation"
    );
    await featureSession.evalJson(`new Promise(resolve => setTimeout(resolve, 300))`);
    const comparison = await featureSession.evalJson(`({
      pinned: document.querySelector(".wf-inspector-hero:has(button.wf-inspector-compare-label) svg[data-wf-id]")?.dataset.wfId,
      selected: document.querySelector(".wf-inspector-hero svg[data-wf-interactive]")?.dataset.wfId,
    })`);
    assert.deepEqual(comparison, { pinned: nextBloomId, selected: "blocks/bright-eyed" });
    assert.deepEqual(await featureSession.evalJson(`[...document.querySelectorAll(".wf-inspector-hero svg[data-wf-id]")].map(svg => svg.dataset.wfSeason)`), ["winter", "winter"]);
    await featureSession.evalJson(`document.querySelector("button.wf-inspector-compare-label").click()`);
    await featureSession.waitFor(`document.querySelectorAll(".wf-inspector-hero").length === 1`, "remove the comparison pin");
    await featureSession.evalJson(`document.querySelector(".wf-inspector-close").click()`);
    await featureSession.waitFor(`!document.querySelector(".wf-inspector-panel")`, "close the second inspector");
    await featureSession.waitFor(`!location.hash`, "closing a replacement dialog to restore the library URL");
    await featureSession.waitFor(
      `document.activeElement.matches('[data-avatar-card="blocks/bright-eyed"] .wf-lib-avatar-trigger')`,
      "focus to return to the second inspector's opener"
    );
    await featureSession.evalJson(`${bloomCard}.querySelector(".wf-lib-avatar-trigger").click()`);
    await featureSession.waitFor(`document.querySelector(".wf-inspector-title")?.textContent === "Chuckle"`, "reopen Bloom");

    // Exercise the drawer with touch input at phone size.
    const mobileSession = featureSession.sessionId;
    await browser.cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
    }, mobileSession);
    await browser.cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true }, mobileSession);
    await featureSession.waitFor(`Boolean(document.querySelector('.wf-inspector-panel[data-drawer="true"]'))`, "mobile drawer");
    await toggleSeasons();
    await selectSeason("autumn");
    await featureSession.evalJson(`document.querySelector(".wf-inspector-seasons :checked").focus()`);
    await browser.cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27,
    }, mobileSession);
    await featureSession.waitFor(
      `document.activeElement.matches('.wf-inspector-season-trigger[aria-expanded="false"]') && Boolean(document.querySelector('.wf-inspector-sizes'))`,
      "Escape to return to sizes and focus the seasons button"
    );
    const drawerAtRest = `document.querySelector(".wf-inspector-panel")?.getBoundingClientRect().bottom === innerHeight - 8`;
    await featureSession.waitFor(drawerAtRest, "drawer to settle above the bottom edge");
    assert.deepEqual(await featureSession.evalJson(`[".wf-inspector-panel", ".wf-inspector-scrim"]
      .map(selector => getComputedStyle(document.querySelector(selector)).willChange)`), ["transform", "opacity"],
      "The spring-driven drawer layers must be composited");
    const { handleY, swipeY, rings } = await featureSession.evalJson(`(() => {
      const panel = document.querySelector(".wf-inspector-panel");
      const center = selector => {
        const rect = panel.querySelector(selector).getBoundingClientRect();
        return Math.round(rect.top + rect.height / 2);
      };
      return {
        handleY: center(".wf-inspector-drawer-handle"),
        swipeY: center(".wf-inspector-hero-wrap"),
        rings: [panel, panel.querySelector(".wf-inspector-layout")].map(el => {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return [rect.left, innerWidth - rect.right, innerHeight - rect.bottom,
            parseFloat(style.borderBottomLeftRadius) > 0 && style.boxShadow !== "none"];
        }),
      };
    })()`);
    assert.deepEqual(rings, [[8, 8, 8, true], [13, 13, 13, true]], "both rounded borders wrap the drawer");
    const touchDrawer = (type, y) => browser.cdp.send("Input.dispatchTouchEvent", {
      type, touchPoints: y === undefined ? [] : [{ x: 195, y }],
    }, mobileSession);
    await touchDrawer("touchStart", handleY);
    await touchDrawer("touchMove", handleY + 65);
    await featureSession.waitFor(`document.querySelector(".wf-inspector-panel").getBoundingClientRect().bottom > innerHeight + 50
      && getComputedStyle(document.querySelector(".wf-inspector-scrim")).opacity < 1
      && getComputedStyle(document.querySelector(".wf-inspector-backdrop")).opacity === "1"`, "only the scrim to fade during a pull");
    // Let the flick velocity expire before releasing a short pull.
    await new Promise(resolve => setTimeout(resolve, 110));
    await touchDrawer("touchEnd");
    await featureSession.waitFor(drawerAtRest, "short pull to spring back");

    // A horizontal gesture over the preview should browse without dismissing the drawer.
    for (const x of [300, 245, 180, 100, null]) {
      await browser.cdp.send("Input.dispatchTouchEvent", {
        type: x === 300 ? "touchStart" : x === null ? "touchEnd" : "touchMove",
        touchPoints: x === null ? [] : [{ x, y: swipeY }],
      }, mobileSession);
    }
    await featureSession.waitFor(
      `document.querySelector('.wf-inspector-browse [aria-current] svg')?.dataset.wfId === "${nextBloomId}"`,
      "mobile swipe to advance to the same neighbor"
    );

    assert.equal(await featureSession.evalJson(selectedEdition), "autumn");
    assert.ok((await featureSession.evalJson(inspectorCode)).includes('season="autumn"'));

    // Close inspector with Escape
    await browser.cdp.send(
      "Input.dispatchKeyEvent",
      { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 },
      featureSession.sessionId
    );
    await featureSession.waitFor(
      `!document.querySelector(".wf-inspector-panel")`,
      "Avatar Inspector to close on Escape"
    );
    await featureSession.waitFor(`!location.hash`, "Escape to restore the library URL");
    await featureSession.evalJson("history.forward()");
    await featureSession.waitFor(
      `document.querySelector('.wf-inspector-browse [aria-current] svg')?.dataset.wfId === ${JSON.stringify(nextBloomId)}`,
      "Forward to reopen the avatar selected by swipe"
    );
    await featureSession.evalJson("history.back()");
    await featureSession.waitFor(
      `!location.hash && !document.querySelector(".wf-inspector-panel")`,
      "one Back to close the dialog after browsing"
    );
    await featureSession.evalJson(`${bloomCard}.querySelector(".wf-lib-avatar-trigger").click()`);
    await featureSession.waitFor(drawerAtRest, "reopened drawer to settle");
    await touchDrawer("touchStart", swipeY);
    await touchDrawer("touchMove", swipeY + 40);
    await touchDrawer("touchMove", swipeY + 180);
    await touchDrawer("touchEnd");
    await featureSession.waitFor(`!location.hash && !document.querySelector(".wf-inspector-panel")
      && document.activeElement === ${bloomCard}.querySelector(".wf-lib-avatar-trigger")`, "downward swipe to dismiss and restore focus");

    const planetMotion = `(() => {
      const hero = document.querySelector('.wf-inspector-hero [data-wf-id="planets/opal"]');
      return hero && ["wind", "current"].map(part => getComputedStyle(hero.querySelector('[data-part="' + part + '"]')).animationPlayState).join(",");
    })()`;
    await featureSession.evalJson(`document.querySelector('[data-avatar-card="planets/opal"] .wf-lib-avatar-trigger').click()`);
    await featureSession.waitFor(`${planetMotion} === "paused,paused"`, "Planet layers to pause on entry");
    await featureSession.waitFor(`${drawerAtRest} && ${planetMotion} === "running,running"`, "Planet layers to animate at rest");
    const planetHandleY = await featureSession.evalJson(`Math.round(document.querySelector(".wf-inspector-drawer-handle").getBoundingClientRect().top + 2)`);
    await touchDrawer("touchStart", planetHandleY);
    await touchDrawer("touchMove", planetHandleY + 65);
    assert.equal(await featureSession.evalJson(planetMotion), "paused,paused", "Planet layers pause during a pull");
    await touchDrawer("touchCancel");
    await featureSession.waitFor(`${drawerAtRest} && ${planetMotion} === "running,running"`, "Planet layers to resume after a canceled pull");
    assert.equal(await featureSession.evalJson(`(() => {
      document.querySelector(".wf-inspector-close").click();
      return ${planetMotion};
    })()`), "paused,paused", "Planet layers pause on dismissal");
    await featureSession.waitFor(`!location.hash && !document.querySelector(".wf-inspector-panel")`, "close mobile Planet inspector");

    await browser.cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    }, mobileSession);
    await featureSession.evalJson(`${bloomCard}.querySelector(".wf-lib-avatar-trigger").click()`);
    await featureSession.waitFor(drawerAtRest, "reduced-motion drawer to open");
    assert.equal(await featureSession.evalJson(`getComputedStyle(document.querySelector(".wf-inspector-panel")).transform`), "none");
    await featureSession.evalJson(`document.querySelector(".wf-inspector-close").click()`);
    await featureSession.waitFor(`!location.hash && !document.querySelector(".wf-inspector-panel")`, "mobile close button to dismiss");
    await browser.cdp.send("Emulation.setEmulatedMedia", { features: [] }, mobileSession);

    await featureSession.evalJson(`(() => {
      document.querySelector(".wf-lib-palette-trigger").click();
    })()`);
    await featureSession.waitFor(
      `Boolean(document.querySelector(".wf-lib-palette-option"))`,
      "Dock palette popover to reopen"
    );
    await featureSession.evalJson(`(() => {
      [...document.querySelectorAll(".wf-lib-palette-option")]
        .find((el) => el.textContent?.trim() === "default").click();
    })()`);
    await featureSession.waitFor(
      `${bloomFill} === ${JSON.stringify(defaultBloomFill)}`,
      "Default palette to restore Bloom artwork"
    );

    // The dock keeps one tab stop per group, including after wrapping around.
    await featureSession.evalJson(`document.querySelector('.wf-lib-palette-option[tabindex="0"]').focus()`);
    await arrow("ArrowLeft");
    await featureSession.waitFor(
      `document.activeElement.matches('.wf-lib-palette-option[aria-checked="true"]') && document.activeElement.textContent.trim() === "mono"`,
      "ArrowLeft to wrap from default to mono"
    );
    await arrow("ArrowRight");
    await featureSession.waitFor(`${bloomFill} === ${JSON.stringify(defaultBloomFill)}`, "ArrowRight to restore default");
    await browser.cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27,
    }, featureSession.sessionId);
    await featureSession.waitFor(
      `!document.querySelector(".wf-lib-palette-popover") && document.activeElement.matches(".wf-lib-palette-trigger")`,
      "Escape to close the palette and return focus"
    );

    // Roll from the separate dock button, with and without motion.
    const fruitId = "fruits/kiwi";
    const fruitIndex = catalog.findIndex(item => item.id === fruitId);
    assert.ok(fruitIndex >= 0, `${fruitId} must be in the library catalog`);
    let previousRoll;
    for (const motion of ["reduce", "no-preference"]) {
      await browser.cdp.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: motion }],
      }, mobileSession);
      const animated = await featureSession.evalJson(`(() => {
        const button = document.querySelector(".wf-lib-shape-dock + .wf-lib-roll");
        const random = Math.random;
        try {
          if (${motion === "reduce"}) Math.random = () => ${(fruitIndex + 0.5) / catalog.length};
          button.click();
        } finally {
          Math.random = random;
        }
        return button.querySelector(".wf-die").getAnimations().length > 0;
      })()`);
      assert.equal(animated, motion === "no-preference");
      const rolled = await featureSession.waitFor(
        `document.querySelector('.wf-inspector-browse [aria-current] svg')?.dataset.wfId`,
        "roll to open a random avatar"
      );
      assert.ok(catalog.some(item => item.id === rolled), `Rolled avatar ${rolled} must be in the library catalog`);
      if (motion === "reduce") assert.equal(rolled, fruitId);
      assert.notEqual(rolled, previousRoll);
      previousRoll = rolled;
      await featureSession.evalJson("history.back()");
      await featureSession.waitFor(
        `!location.hash && !document.querySelector(".wf-inspector-panel") && document.activeElement.matches(".wf-lib-roll")`,
        "closing the random avatar to restore focus to Roll"
      );
    }
    await browser.cdp.send("Emulation.setEmulatedMedia", { features: [] }, mobileSession);

    assert.deepEqual(featureSession.errors, [], `Unexpected feature-session errors: ${featureSession.errors.join("; ")}`);
  } finally {
    await featureSession.dispose();
  }

  console.log(
    `Library session + inspector + PNG/ZIP verification passed (${configuredName} / ${configuredPack} / ${configuredShape} -> ${expectedAvatar.id}).`
  );
} finally {
  if (browser) await browser.close();
  if (serverHandle) {
    await stopChild(serverHandle.child);
    const stderr = serverHandle.getStderr().trim();
    if (stderr && process.exitCode) {
      console.error(stderr);
    }
  }
}
