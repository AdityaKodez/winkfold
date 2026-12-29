import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSyncedPackDownloadHref,
  packGridSponsorSignature,
  packGridSsrKey,
  readReusablePackGridSsr,
  revokeBlobHref,
} from "../lib/pack-grid-ssr-reuse.js";

function buildHref({ avatar, shape = "auto", palette = "default", download = false, name }) {
  const params = new URLSearchParams({
    avatar,
    size: "128",
    motion: "auto",
    ...(download ? { download: "1" } : {}),
  });
  if (shape !== "auto") params.set("shape", shape);
  if (palette !== "default") {
    params.set("palette", palette);
    if (name) params.set("name", name);
  }
  return `/api/avatar?${params}`;
}

test("packGridSsrKey includes every displayed sponsor field", () => {
  assert.equal(packGridSsrKey("doodles"), "doodles:");
  assert.equal(
    packGridSsrKey("doodles", {
      name: "Acme",
      href: "https://acme.example",
      logo: "/acme.svg",
      tagline: "Ships widgets",
    }),
    `doodles:${JSON.stringify(["Acme", "https://acme.example", "/acme.svg", "Ships widgets"])}`,
  );
  assert.notEqual(
    packGridSponsorSignature({
      name: "Acme",
      href: "https://example.com/path:https://other.example/next",
    }),
    packGridSponsorSignature({
      name: "Acme:https://example.com/path",
      href: "https://other.example/next",
    }),
  );
  assert.notEqual(
    packGridSponsorSignature({
      name: "Acme",
      href: "https://acme.example",
      logo: "/acme.svg",
      tagline: "Old",
    }),
    packGridSponsorSignature({
      name: "Acme",
      href: "https://acme.example",
      logo: "/acme.svg",
      tagline: "New",
    }),
  );
});

test("readReusablePackGridSsr skips missing or mismatched sponsor signatures", () => {
  const expected = `doodles:${JSON.stringify(["Acme", "https://acme.example", "/acme.svg", "Ships widgets"])}`;
  const matching = {
    getAttribute(name) {
      return name === "data-ssr-key" ? expected : null;
    },
    innerHTML: "<ul data-sponsor=\"Acme\">grid</ul>",
  };
  const stale = {
    getAttribute(name) {
      return name === "data-ssr-key"
        ? `doodles:${JSON.stringify(["Acme", "https://acme.example", "/acme.svg", "Old tagline"])}`
        : null;
    },
    innerHTML: "<ul data-sponsor=\"stale\">grid</ul>",
  };
  const missing = {
    getAttribute() {
      return null;
    },
    innerHTML: "<ul>legacy</ul>",
  };

  assert.deepEqual(readReusablePackGridSsr(matching, expected), {
    key: expected,
    html: matching.innerHTML,
  });
  assert.equal(readReusablePackGridSsr(stale, expected), null);
  assert.equal(readReusablePackGridSsr(missing, expected), null);
  assert.equal(readReusablePackGridSsr(null, expected), null);
});

test("buildSyncedPackDownloadHref matches the current selection after switching back", () => {
  const initial = "/api/avatar?avatar=petals%2Fbloom&size=128&motion=auto&download=1";
  const afterCircle = buildSyncedPackDownloadHref(initial, buildHref, {
    shape: "circle",
    palette: "default",
  });
  assert.match(afterCircle, /[?&]shape=circle(?:&|$)/);
  assert.match(afterCircle, /[?&]download=1(?:&|$)/);

  // Repro: Auto -> Circle rewrite, then back to Auto before the client grid loads.
  const afterAuto = buildSyncedPackDownloadHref(afterCircle, buildHref, {
    shape: "auto",
    palette: "default",
  });
  assert.doesNotMatch(afterAuto, /shape=/);
  assert.match(afterAuto, /avatar=petals%2Fbloom/);
  assert.match(afterAuto, /[?&]download=1(?:&|$)/);

  const afterPalette = buildSyncedPackDownloadHref(afterAuto, buildHref, {
    shape: "square",
    palette: "mono",
    name: "Bloom",
  });
  assert.match(afterPalette, /[?&]shape=square(?:&|$)/);
  assert.match(afterPalette, /[?&]palette=mono(?:&|$)/);
  assert.match(afterPalette, /[?&]name=Bloom(?:&|$)/);
  assert.match(afterPalette, /[?&]download=1(?:&|$)/);
});

test("revokeBlobHref only revokes blob URLs", () => {
  const revoked = [];
  const originalRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = (url) => {
    revoked.push(url);
  };
  try {
    revokeBlobHref("/api/avatar?avatar=doodles%2Fnova&download=1");
    revokeBlobHref("blob:http://localhost/stale-download");
    assert.deepEqual(revoked, ["blob:http://localhost/stale-download"]);
  } finally {
    URL.revokeObjectURL = originalRevoke;
  }
});
