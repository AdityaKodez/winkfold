export type CodeLanguage = "tsx" | "jsx" | "ts" | "js" | "bash" | "html";

export type TokenType =
  | "plain"
  | "keyword"
  | "string"
  | "comment"
  | "number"
  | "tag"
  | "component"
  | "attr"
  | "fn"
  | "punct"
  | "flag"
  | "property";

export interface SyntaxToken {
  type: TokenType;
  value: string;
}

const JS_KEYWORDS = new Set([
  "import", "from", "export", "default", "function", "return", "const", "let", "var",
  "type", "interface", "as", "if", "else", "for", "of", "in", "new", "true", "false",
  "null", "undefined", "async", "await", "typeof", "readonly",
]);

const BASH_COMMANDS = new Set([
  "npm", "npx", "pnpm", "yarn", "bun", "bunx", "curl", "cd", "mkdir", "ls", "git", "node",
]);

const BASH_SUBCOMMANDS = new Set([
  "install", "i", "add", "run", "dev", "build", "start", "test", "pack",
]);

// Sticky O(N) regexes avoid slicing the remaining source string on every token.
const RE_WS = /\s+/y;
const RE_BASH_WORD = /[^\s]+/y;
const RE_QUOTED = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/y;
const RE_JSX_CLOSE = /<\/([A-Za-z_][\w.-]*)/y;
const RE_JSX_OPEN = /<([A-Za-z_][\w.-]*)/y;
const RE_NUMBER = /\d+(?:\.\d+)?/y;
const RE_IDENT = /[A-Za-z_$][\w$-]*/y;

function matchAt(re: RegExp, input: string, index: number): RegExpExecArray | null {
  re.lastIndex = index;
  return re.exec(input);
}

function tokenizeBash(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const lines = code.split("\n");

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    if (lineIndex > 0) tokens.push({ type: "plain", value: "\n" });
    const line = lines[lineIndex];
    let i = 0;
    let isFirstWord = true;
    let expectSubcommand = false;

    while (i < line.length) {
      const ws = matchAt(RE_WS, line, i);
      if (ws) {
        tokens.push({ type: "plain", value: ws[0] });
        i += ws[0].length;
        continue;
      }
      if (line[i] === "#") {
        tokens.push({ type: "comment", value: line.slice(i) });
        break;
      }
      if (line[i] === '"' || line[i] === "'") {
        const quoted = matchAt(RE_QUOTED, line, i);
        const value = quoted ? quoted[0] : line.slice(i);
        tokens.push({ type: "string", value });
        isFirstWord = false;
        expectSubcommand = false;
        i += value.length;
        continue;
      }
      const word = matchAt(RE_BASH_WORD, line, i)![0];
      if (isFirstWord && BASH_COMMANDS.has(word)) {
        tokens.push({ type: "fn", value: word });
        isFirstWord = false;
        expectSubcommand = true;
      } else if (expectSubcommand && BASH_SUBCOMMANDS.has(word)) {
        tokens.push({ type: "keyword", value: word });
        expectSubcommand = false;
      } else if (word.startsWith("-")) {
        tokens.push({ type: "flag", value: word });
        expectSubcommand = false;
      } else if (word.startsWith("@") || word.startsWith("http") || word.startsWith("/")) {
        tokens.push({ type: "string", value: word });
        expectSubcommand = false;
      } else {
        tokens.push({ type: "plain", value: word });
        isFirstWord = false;
        expectSubcommand = false;
      }
      i += word.length;
    }
  }
  return tokens;
}

function tokenizeJsxTsx(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  let inTag = false;
  let tagBraceDepth = 0;
  let prevNonSpace = "";

  const push = (type: TokenType, value: string, nonSpace = true) => {
    tokens.push({ type, value });
    if (nonSpace) prevNonSpace = value;
  };

  while (i < code.length) {
    const ch = code[i];

    const ws = matchAt(RE_WS, code, i);
    if (ws) {
      push("plain", ws[0], false);
      i += ws[0].length;
      continue;
    }

    if (ch === "/" && code[i + 1] === "/") {
      const nl = code.indexOf("\n", i + 2);
      const end = nl === -1 ? code.length : nl;
      push("comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === "/" && code[i + 1] === "*") {
      const end = code.indexOf("*/", i + 2);
      const j = end === -1 ? code.length : end + 2;
      push("comment", code.slice(i, j));
      i = j;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      const quoted = matchAt(RE_QUOTED, code, i);
      const value = quoted ? quoted[0] : code.slice(i);
      push("string", value);
      i += value.length;
      continue;
    }

    if (ch === "<" && (!inTag || tagBraceDepth > 0)) {
      const tagMatch = matchAt(RE_JSX_CLOSE, code, i) ?? matchAt(RE_JSX_OPEN, code, i);
      if (tagMatch) {
        const isClosing = tagMatch[0].startsWith("</");
        push("punct", isClosing ? "</" : "<");
        const name = tagMatch[1];
        push(name.charCodeAt(0) >= 65 && name.charCodeAt(0) <= 90 ? "component" : "tag", name);
        inTag = true;
        tagBraceDepth = 0;
        i += tagMatch[0].length;
        continue;
      }
    }

    if (inTag && tagBraceDepth === 0) {
      if (ch === "/" && code[i + 1] === ">") {
        push("punct", "/>");
        inTag = false;
        i += 2;
        continue;
      }
      if (ch === ">") {
        push("punct", ">");
        inTag = false;
        i++;
        continue;
      }
    }

    if (inTag && ch === "{") {
      tagBraceDepth++;
      push("punct", "{");
      i++;
      continue;
    }

    if (inTag && ch === "}" && tagBraceDepth > 0) {
      tagBraceDepth--;
      push("punct", "}");
      i++;
      continue;
    }

    if (ch >= "0" && ch <= "9") {
      const num = matchAt(RE_NUMBER, code, i);
      if (num) {
        push("number", num[0]);
        i += num[0].length;
        continue;
      }
    }

    const ident = matchAt(RE_IDENT, code, i);
    if (ident) {
      const word = ident[0];
      const nextChar = code[i + word.length];
      const firstCode = word.charCodeAt(0);
      const isUpper = firstCode >= 65 && firstCode <= 90;
      const isLower = firstCode >= 97 && firstCode <= 122;

      if (inTag && tagBraceDepth === 0 && (nextChar === "=" || (!JS_KEYWORDS.has(word) && isLower))) {
        push("attr", word);
      } else if (JS_KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (nextChar === "(") {
        push("fn", word);
      } else if (prevNonSpace === ".") {
        push("property", word);
      } else if (isUpper) {
        push("component", word);
      } else if (nextChar === ":" && prevNonSpace !== "?") {
        push("property", word);
      } else {
        push("plain", word);
      }
      i += word.length;
      continue;
    }

    if (ch === "=" && code[i + 1] === ">") {
      push("keyword", "=>");
      i += 2;
      continue;
    }

    push("{}[]().,;:=<>+-*/!?&|".includes(ch) ? "punct" : "plain", ch);
    i++;
  }

  return tokens;
}

const highlightCache = new Map<string, readonly SyntaxToken[]>();

export function highlightCode(code: string, language: CodeLanguage): readonly SyntaxToken[] {
  const trimmed = code.replace(/^\n+|\n+$/g, "");
  const key = `${language}:${trimmed}`;
  const cached = highlightCache.get(key);
  if (cached) return cached;

  const tokens = language === "bash" ? tokenizeBash(trimmed) : tokenizeJsxTsx(trimmed);
  if (highlightCache.size >= 128) highlightCache.clear();
  highlightCache.set(key, tokens);
  return tokens;
}
