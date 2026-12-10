import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  avatarApiUrl,
  buildPlaygroundSnippet,
  parseCustomColors,
  settingsFromParams,
  settingsParams,
  supportsPhoto,
} from "../lib/playground.ts";

const parse = (query) => settingsFromParams(new URLSearchParams(query));

// interactive accepts the usual "false" encodings
for (const value of ["false", "FALSE", "0", " false "]) assert.equal(parse(`interactive=${value}`).interactive, false, value);
for (const value of ["true", "1", ""]) assert.equal(parse(`interactive=${value}`).interactive, true, value);
assert.equal(parse("").interactive, true);

// URL <-> settings round trip, including sizes that are not multiples of 8
const custom = { ...DEFAULT_SETTINGS, name: "Ada", size: 101, shape: "squircle", motion: "off" };
assert.deepEqual(parse(settingsParams(custom).toString()), custom);
assert.equal(settingsParams(DEFAULT_SETTINGS).toString(), "");

// values are clamped
assert.equal(parse("size=9999").size, 512);
assert.equal(parse("size=1").size, 16);

// custom colors share one 12-color limit between preview and code
const many = Array.from({ length: 15 }, (_, i) => `#${String(i).padStart(2, "0")}aaaa`).join(",");
assert.equal(parseCustomColors(many).length, 12);
const snippet = buildPlaygroundSnippet({ ...DEFAULT_SETTINGS, colors: many }, "react");
assert.equal((snippet.match(/#\d\daaaa/g) ?? []).length, 12);

// group snippets export the configured size
const group = buildPlaygroundSnippet({ ...DEFAULT_SETTINGS, mode: "group", size: 256 }, "react");
assert.match(group, /size=\{256\}/);

// JavaScript and URL targets cannot show a photo
assert.equal(supportsPhoto("js"), false);
assert.equal(supportsPhoto("url"), false);
assert.equal(supportsPhoto("react"), true);
assert.equal(supportsPhoto("html"), true);
assert.match(buildPlaygroundSnippet({ ...DEFAULT_SETTINGS, photo: "https://example.com/a.png" }, "react"), /src=/);

// hosted URLs never send "hover", which the API does not accept
assert.ok(!avatarApiUrl({ ...DEFAULT_SETTINGS, motion: "hover" }, "svg").includes("motion=hover"));
assert.ok(avatarApiUrl({ ...DEFAULT_SETTINGS, motion: "always" }, "svg").includes("motion=always"));

console.log("playground checks passed");
