// Shared creator record shape (short keys, same as the original artifact's data):
// n name, h handle, u profile url, p platform, c city, r region, cs city source, ni niche(s),
// ns niche source, lg language, g gender, f followers, v avg views,
// ncr non-collab reel, cr collab reel, ugc, yt YT short, un rate with no deliverable named,
// neg negotiated, st status (Executed | Selected | ""), cp campaigns[], lv latest live post url,
// sh sheets the creator came from[], lo lowest rate, lf what the lowest rate is for (computed on read).

export const STRING_FIELDS = ["n", "h", "u", "p", "c", "r", "cs", "ni", "ns", "lg", "g", "st", "lv"];
export const NUMBER_FIELDS = ["f", "v", "ncr", "cr", "ugc", "yt", "un", "neg"];
const RATE_LABELS = { ncr: "Non-collab reel", cr: "Collab reel", ugc: "UGC", yt: "YT short", un: "Unspecified" };

// Whitelists and bounds one uploaded record. Returns null if it can't identify a creator.
export function sanitize(r) {
  if (!r || typeof r !== "object") return null;
  const out = {};
  for (const k of STRING_FIELDS) {
    if (typeof r[k] === "string" && r[k].trim()) out[k] = r[k].trim().slice(0, 500);
  }
  for (const k of NUMBER_FIELDS) {
    const n = r[k];
    if (typeof n === "number" && Number.isFinite(n) && n >= 0) out[k] = Math.round(n);
  }
  if (Array.isArray(r.cp)) {
    const cp = [...new Set(r.cp.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 300)))];
    if (cp.length) out.cp = cp.slice(0, 200);
  }
  if (Array.isArray(r.sh)) {
    const sh = [...new Set(r.sh.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 200)))];
    if (sh.length) out.sh = sh.slice(0, 100);
  }
  const key = (out.h || out.u || out.n || "").toLowerCase();
  if (!key) return null;
  return { key, data: out };
}

// Fills defaults and computes the lowest rate, so the page always gets complete records.
export function normalize(d) {
  const c = {};
  for (const k of STRING_FIELDS) c[k] = typeof d[k] === "string" ? d[k] : "";
  for (const k of NUMBER_FIELDS) c[k] = typeof d[k] === "number" ? d[k] : null;
  c.cp = Array.isArray(d.cp) ? d.cp : [];
  c.sh = Array.isArray(d.sh) ? d.sh : [];
  let lo = null, lf = "";
  for (const k of Object.keys(RATE_LABELS)) {
    if (c[k] != null && (lo == null || c[k] < lo)) { lo = c[k]; lf = RATE_LABELS[k]; }
  }
  if (lo == null && c.neg != null) { lo = c.neg; lf = "Negotiated"; }
  c.lo = lo;
  c.lf = lf;
  c._i = d._i ?? 0;
  return c;
}

// "Best known first": went live with us, then selected, then most campaigns, then upload order.
export function bestKnownFirst(a, b) {
  const rank = (x) => (x.st === "Executed" ? 2 : x.st === "Selected" ? 1 : 0);
  return rank(b) - rank(a) || b.cp.length - a.cp.length || a._i - b._i;
}
