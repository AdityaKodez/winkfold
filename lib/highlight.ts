import { LruCache } from "./lru-cache";

export type CodeLanguage = "tsx" | "jsx" | "ts" | "js" | "bash" | "html" | "dart";
export type TokenType = "plain" | "keyword" | "string" | "comment" | "number" | "tag" | "component" | "attr" | "fn" | "punct" | "flag" | "property";
export interface SyntaxToken { type: TokenType; value: string }

const JS_KEYWORDS = new Set([
  "import", "from", "export", "default", "function", "return", "const", "let", "var",
  "type", "interface", "as", "if", "else", "for", "of", "in", "new", "true", "false",
  "null", "undefined", "async", "await", "typeof", "readonly",
]);
const DART_KEYWORDS = new Set([
  "import", "export", "class", "extends", "implements", "with", "final", "const", "var", "late",
  "required", "void", "return", "if", "else", "for", "in", "new", "true", "false", "null",
  "this", "super", "async", "await", "static", "is", "as", "show", "hide",
]);
const BASH_CMDS = new Set(["npm", "npx", "pnpm", "yarn", "bun", "bunx", "curl", "cd", "mkdir", "ls", "git", "node", "flutter", "dart"]);
const BASH_SUBS = new Set(["install", "i", "add", "run", "dev", "build", "start", "test", "pack", "pub"]);
const PUNCT_CHARS = new Set("{}[]().,;:=<>+-*/!?&|");

const RE_WS = /\s+/y;
const RE_WORD = /[^\s]+/y;
const RE_QUOTED = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/y;
const RE_TAG = /<(\/?)([A-Za-z_][\w.-]*)/y;
const RE_NUM = /\d+(?:\.\d+)?/y;
const RE_IDENT = /[A-Za-z_$][\w$-]*/y;

const matchAt = (re: RegExp, input: string, index: number) => { re.lastIndex = index; return re.exec(input); };

function tokenizeBash(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const lines = code.split("\n");
  for (let li = 0; li < lines.length; li++) {
    if (li > 0) tokens.push({ type: "plain", value: "\n" });
    const line = lines[li];
    let i = 0, first = true, sub = false;
    while (i < line.length) {
      const ws = matchAt(RE_WS, line, i);
      if (ws) { tokens.push({ type: "plain", value: ws[0] }); i += ws[0].length; continue; }
      if (line[i] === "#") { tokens.push({ type: "comment", value: line.slice(i) }); break; }
      if (line[i] === '"' || line[i] === "'") {
        const val = matchAt(RE_QUOTED, line, i)?.[0] ?? line.slice(i);
        tokens.push({ type: "string", value: val });
        first = sub = false; i += val.length; continue;
      }
      const word = matchAt(RE_WORD, line, i)![0];
      if (first && BASH_CMDS.has(word)) { tokens.push({ type: "fn", value: word }); first = false; sub = true; }
      else if (sub && BASH_SUBS.has(word)) { tokens.push({ type: "keyword", value: word }); sub = false; }
      else if (word.startsWith("-")) { tokens.push({ type: "flag", value: word }); sub = false; }
      else if (word.startsWith("@") || word.startsWith("http") || word.startsWith("/")) { tokens.push({ type: "string", value: word }); sub = false; }
      else { tokens.push({ type: "plain", value: word }); first = sub = false; }
      i += word.length;
    }
  }
  return tokens;
}

function tokenizeCode(code: string, keywords = JS_KEYWORDS, markup = true): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0, inTag = false, braceDepth = 0, prev = "";
  const push = (type: TokenType, value: string, track = true) => { tokens.push({ type, value }); if (track) prev = value; };

  while (i < code.length) {
    const ch = code[i];
    const ws = matchAt(RE_WS, code, i);
    if (ws) { push("plain", ws[0], false); i += ws[0].length; continue; }
    if (ch === "/" && (code[i + 1] === "/" || code[i + 1] === "*")) {
      const marker = code[i + 1] === "/" ? "\n" : "*/";
      const idx = code.indexOf(marker, i + 2);
      const end = idx < 0 ? code.length : idx + (marker === "*/" ? 2 : 0);
      push("comment", code.slice(i, end)); i = end; continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const val = matchAt(RE_QUOTED, code, i)?.[0] ?? code.slice(i);
      push("string", val); i += val.length; continue;
    }
    if (markup && ch === "<" && (!inTag || braceDepth > 0)) {
      const m = matchAt(RE_TAG, code, i);
      if (m) {
        push("punct", m[1] ? "</" : "<");
        const c = m[2].charCodeAt(0);
        push(c >= 65 && c <= 90 ? "component" : "tag", m[2]);
        inTag = true; braceDepth = 0; i += m[0].length; continue;
      }
    }
    if (inTag && braceDepth === 0 && (ch === ">" || (ch === "/" && code[i + 1] === ">"))) {
      const tok = ch === ">" ? ">" : "/>";
      push("punct", tok); inTag = false; i += tok.length; continue;
    }
    if (inTag && ch === "{") { braceDepth++; push("punct", "{"); i++; continue; }
    if (inTag && ch === "}" && braceDepth > 0) { braceDepth--; push("punct", "}"); i++; continue; }
    if (ch >= "0" && ch <= "9") {
      const num = matchAt(RE_NUM, code, i);
      if (num) { push("number", num[0]); i += num[0].length; continue; }
    }
    const ident = matchAt(RE_IDENT, code, i);
    if (ident) {
      const w = ident[0], next = code[i + w.length], fc = w.charCodeAt(0);
      const type: TokenType =
        inTag && braceDepth === 0 && (next === "=" || (!keywords.has(w) && fc >= 97 && fc <= 122)) ? "attr"
        : keywords.has(w) ? "keyword"
        : next === "(" ? "fn"
        : prev === "." ? "property"
        : fc >= 65 && fc <= 90 ? "component"
        : next === ":" && prev !== "?" ? "property" : "plain";
      push(type, w); i += w.length; continue;
    }
    if (ch === "=" && code[i + 1] === ">") { push("keyword", "=>"); i += 2; continue; }
    push(PUNCT_CHARS.has(ch) ? "punct" : "plain", ch);
    i++;
  }
  return tokens;
}

const highlightCache = new LruCache<string, readonly SyntaxToken[]>(128);

export function highlightCode(code: string, language: CodeLanguage): readonly SyntaxToken[] {
  const trimmed = code.replace(/^\n+|\n+$/g, "");
  const key = `${language}:${trimmed}`;
  const cached = highlightCache.get(key);
  if (cached) return cached;
  const tokens = language === "bash" ? tokenizeBash(trimmed)
    : language === "dart" ? tokenizeCode(trimmed, DART_KEYWORDS, false)
    : tokenizeCode(trimmed);
  highlightCache.set(key, tokens);
  return tokens;
}
