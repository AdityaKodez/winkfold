const projectId = "cdc61d31-9c37-4adb-b849-2108421fe748";
export const audienceKey = "winkfold:sponsor-audience:v1";

// Vercel production totals through Dec 14. Geography is a separate union of
// Talvess and daily Tracwell country codes through Dec 17 (reports cap at 100).
const launch = {
  through: "2026-12-14",
  visitors: 16130,
  pageViews: 53522,
  pages: { "/": 15464, "/docs": 5203, "/library": 3169 },
  countries: "AE AL AM AR AT AU AZ BA BB BD BE BG BH BJ BR BY CA CD CH CI CL CM CN CO CR CY CZ DE DK DO DZ EC EE EG ES ET FI FR GB GE GH GM GR GT HK HN HR HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KR KW KZ LA LB LK LT LV LY MA MC MD MK ML MM MN MO MT MU MV MX MY MZ NE NG NI NL NO NP NZ OM PA PE PH PK PL PR PS PT PY QA RE RO RS RU RW SA SB SE SG SI SK SN SO TG TH TJ TN TR TW TZ UA UG US UY UZ VE VN XK ZA".split(" "),
};
export type SponsorStats = typeof launch;

// Verified Dec 15–17 Tracwell report, used before the first scheduled refresh.
export const fallbackAudience: SponsorStats = {
  through: "2026-12-17",
  visitors: launch.visitors + 1860,
  pageViews: launch.pageViews + 4340,
  pages: { "/": launch.pages["/"] + 1732, "/docs": launch.pages["/docs"] + 702, "/library": launch.pages["/library"] + 622 },
  countries: launch.countries,
};

type Row = { value: string; count: number };
function count(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Invalid Tracwell count");
  }
  return value;
}

function rows(value: unknown): Row[] {
  if (!Array.isArray(value)) throw new Error("Missing Tracwell breakdown");
  return value.map((row) => {
    if (typeof row?.value !== "string") throw new Error("Invalid Tracwell breakdown");
    return { value: row.value, count: count(row.count) };
  });
}

async function overview(key: string, from: string, to: string) {
  const response = await fetch("https://tracwell.app/mcp", {
    // Our Workers runtime rejects redirect: "error". Let response.ok reject 3xx without forwarding the key.
    method: "POST", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${key}`, Accept: "application/json, text/event-stream", "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "analytics_overview", arguments: { projectId, from, to } },
    }),
  });
  if (!response.ok) throw new Error(`Tracwell HTTP ${response.status}`);

  // The stateless MCP call returns one JSON-RPC message, either as JSON or SSE.
  const body = await response.text();
  const payload = response.headers.get("content-type")?.includes("text/event-stream")
    ? body.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5)).join("\n")
    : body;
  let message;
  try {
    message = JSON.parse(payload);
  } catch {
    throw new Error("Invalid Tracwell response");
  }
  const report = message?.result?.structuredContent;
  if (message?.result?.isError || message?.error || report?.projectId !== projectId ||
    report.range?.from !== from || report.range?.to !== to || report.range?.timezone !== "UTC" ||
    report.importedHistory) {
    throw new Error("Tracwell did not return the requested Winkfold report");
  }
  return {
    visitors: count(report.metrics?.visitors?.value),
    pageViews: count(report.metrics?.views?.value),
    pages: rows(report.breakdowns?.pages),
    countries: rows(report.breakdowns?.countries),
  };
}

export function lastCompleteDay(now: number) {
  return new Date(now - 86400000).toISOString().slice(0, 10);
}

export async function refreshAudience(key: string, through: string, previous: SponsorStats = launch): Promise<SponsorStats> {
  if (previous.through >= through) return previous;
  const from = new Date(Date.parse(previous.through) + 86400000).toISOString().slice(0, 10);
  const report = await overview(key, from, through);
  if (report.visitors > report.pageViews || (report.visitors > 0 && !report.pages.length)) {
    throw new Error("Inconsistent Tracwell totals");
  }
  const pages = { ...previous.pages };
  for (const path of Object.keys(pages) as (keyof typeof pages)[]) {
    const row = report.pages.find((item) => item.value === path);
    if (row && row.count > report.visitors) throw new Error("Invalid Tracwell page count");
    pages[path] += row?.count ?? 0;
  }
  const countries = new Set(previous.countries);
  for (const row of report.countries) {
    if (row.count && /^[A-Z]{2}$/.test(row.value) && row.value !== "ZZ" && row.value !== "XX") countries.add(row.value);
  }
  return {
    through, pages, countries: [...countries],
    visitors: previous.visitors + report.visitors,
    pageViews: previous.pageViews + report.pageViews,
  };
}
