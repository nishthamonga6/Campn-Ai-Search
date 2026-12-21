// Reads creator CSV sheets in the browser and turns them into creator records.
// Columns are matched by their heading, so sheets don't need an exact template.
// A sheet may hold several tables, each with its own header row; each table is mapped separately.
import Papa from "papaparse";

const norm = (s) => String(s ?? "").replace(/^\uFEFF/, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Order matters: the first rule that matches a heading decides its field,
// and the first heading in a table to claim a field wins.
const RULES = [
  ["skip", /\b(phone|mobile|whatsapp|contact|e ?mail|mail|gst|pan|bank|account|ifsc|upi|aadhaar|password|engagement|cpv|cpm|er|notes?|comments?|remarks?|age|s no|sr no|serial|tier)\b/],
  ["st", /status|stage|went live|is live|shortlist|selected/],
  ["ncr", /non ?collab/],
  ["cr", /collab/],
  ["ugc", /\bugc\b/],
  ["yt", /\bshorts?\b|youtube (rate|commercial|cost)/],
  ["neg", /negotiat|final (rate|price|amount|cost|commercial)/],
  ["f", /follower|subscriber|\bsubs\b/],
  ["v", /\bviews?\b/],
  ["lv", /\blive\b|post link|content link|reel link|video link|post url/],
  ["ncr", /\breels?\b/],
  ["cp", /campaign|^brand$|brand name|project/],
  ["ni", /niche|categor|genre|content type/],
  ["c", /city|location/],
  ["addr", /address/],
  ["r", /region|\bstate\b|zone|country/],
  ["g", /gender|\bsex\b/],
  ["lg", /language/],
  ["p", /platform/],
  ["h", /handle|username|user name|\bid\b/],
  ["u", /profile|link|url|instagram|insta|youtube|channel/],
  ["un", /rate|cost|price|commercial|charge|fee|amount|total/],
  ["n", /name|creator|influencer/],
];

export const FIELD_LABELS = {
  n: "Name", h: "Handle", u: "Profile link", p: "Platform", c: "City", addr: "Address (city read from it)",
  r: "Region", ni: "Niche", g: "Gender", lg: "Language", f: "Followers", v: "Avg views",
  ncr: "Non-collab reel", cr: "Collab reel", ugc: "UGC", yt: "YT short / YouTube", un: "Rate (deliverable not named)",
  neg: "Negotiated", st: "Status", cp: "Campaign", lv: "Live post link",
};

export const TEMPLATE_HEADERS = ["Name", "Handle", "Profile link", "Platform", "City", "Region", "Niche", "Gender", "Language", "Followers", "Avg views", "Non-collab reel", "Collab reel", "UGC", "YT short", "Negotiated", "Status", "Campaign", "Live link"];
export const TEMPLATE_ROW = ["Mrinaal Kapoor", "@_thefragranceguy_", "https://www.instagram.com/_thefragranceguy_/", "Instagram", "Delhi", "Delhi NCR", "perfume reviewer, lifestyle", "Male", "Hindi", "15.3k", "50k", "3500", "7000", "", "", "5000", "Went live", "Envy Perfume Reviewers Campaign September 2026", "https://www.instagram.com/reel/abc/"];

const RATE_FIELDS = new Set(["ncr", "cr", "ugc", "yt", "un", "neg"]);
const NUMBER_FIELDS = new Set(["f", "v", ...RATE_FIELDS]);

const REGION_OF = {
  delhi: "Delhi NCR", "new delhi": "Delhi NCR", "delhi ncr": "Delhi NCR", ncr: "Delhi NCR", noida: "Delhi NCR", "greater noida": "Delhi NCR",
  gurgaon: "Delhi NCR", gurugram: "Delhi NCR", ghaziabad: "Delhi NCR", faridabad: "Delhi NCR",
  mumbai: "Mumbai", bombay: "Mumbai", thane: "Mumbai", "navi mumbai": "Mumbai", bandra: "Mumbai", andheri: "Mumbai",
  bangalore: "Bangalore", bengaluru: "Bangalore",
  chandigarh: "Chandigarh tricity", mohali: "Chandigarh tricity", panchkula: "Chandigarh tricity", zirakpur: "Chandigarh tricity",
};
const CITY_TYPOS = {
  dehli: "delhi", banglore: "bangalore", gurgoan: "gurgaon", ahemdabad: "ahmedabad", vadodra: "vadodara", gujrat: "gujarat",
  jalander: "jalandhar", japur: "jaipur", uttrakhand: "uttarakhand", "uttarakhand roorkee": "roorkee", up: "uttar pradesh", mp: "madhya pradesh",
};
const KNOWN_CITIES = [...Object.keys(REGION_OF), "pune", "hyderabad", "kolkata", "chennai", "jaipur", "lucknow", "ahmedabad", "indore", "bhopal", "surat", "kochi", "goa", "dehradun", "ludhiana", "amritsar", "jalandhar", "patna", "nagpur", "vadodara", "kanpur", "agra", "varanasi", "bhubaneswar", "guwahati", "coimbatore", "mysore", "visakhapatnam", "srinagar", "jammu", "shimla", "raipur", "ranchi"]
  .sort((a, b) => b.length - a.length);
const NICHE_FIXES = { fasion: "fashion", fahion: "fashion", fitnesss: "fitness", perfumer: "perfume reviewer", perfume: "perfume reviewer", perfumes: "perfume reviewer", "perfume reviewers": "perfume reviewer", caree: "career", careers: "career" };
const TIER_WORDS = /^(nano|micro|macro|mega|mid|mid tier|tier \d)$/i;

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const clean = (v) => String(v ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
const blank = (v) => v == null || /^(|-+|na|n\/a|nil|none|null|tbd|\?)$/i.test(clean(v));

export function toNumber(v) {
  if (v == null) return null;
  const s = String(v).toLowerCase().replace(/₹|rs\.?|inr|\/-|,|\s/g, "");
  const m = s.match(/(\d+(?:\.\d+)?)(k|mn|m|lakhs|lakh|lac|l|cr)?/);
  if (!m) return null;
  const mult = { k: 1e3, m: 1e6, mn: 1e6, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, cr: 1e7 }[m[2]] || 1;
  const n = Math.round(+m[1] * mult);
  return Number.isFinite(n) ? n : null;
}
const otherCurrency = (v) => /\b(aed|usd|eur|gbp|sar|qar|dirhams?)\b|\$|€|£/i.test(String(v));

// Google Sheets names downloads "<Spreadsheet> - <Tab>.csv". Strip the shared spreadsheet part.
export function tabNames(fileNames) {
  const bases = fileNames.map((n) => n.replace(/\.csv$/i, "").trim());
  const parts = bases.map((b) => b.split(" - "));
  let common = 0;
  if (bases.length > 1) {
    while (parts.every((p) => p.length > common + 1 && p[common] === parts[0][common])) common++;
  } else if (parts[0].length > 1) {
    common = parts[0].length - 1;
  }
  return bases.map((b, i) => parts[i].slice(common).join(" - ") || b);
}

// "Nano Lifestyle" -> lifestyle, "Rappers" -> rapper, "Perfume Reviewers - UAE" -> perfume reviewer (+ region UAE)
export function tabInfo(tab) {
  const [first, ...rest] = String(tab).split(" - ");
  let n = first.toLowerCase()
    .replace(/\b(nano|micro|macro|mega|tier|profiles?|creators?|influencers?|discovery|data|list|sheet)\b/g, " ")
    .replace(/\s+/g, " ").trim();
  if (/[a-z]{3}s$/.test(n) && !/ss$/.test(n)) n = n.slice(0, -1);
  n = NICHE_FIXES[n] || n;
  const extra = rest.join(" - ").trim();
  return { niche: n, region: extra && extra.length <= 20 ? extra : "" };
}

export function mapHeaders(headers) {
  const map = {}, used = new Set(), ignored = [];
  let sawYoutube = false;
  headers.forEach((h, idx) => {
    const n = norm(h);
    let field = n ? RULES.find(([, re]) => re.test(n))?.[0] : undefined;
    // A bare "Commercials" after a YouTube link column is the YouTube rate.
    if (sawYoutube && /^(commercials?|rate|cost)$/.test(n)) field = "yt";
    if (/youtube/.test(n)) sawYoutube = true;
    if (!field || field === "skip" || used.has(field)) { if (clean(h)) ignored.push(clean(h)); return; }
    map[idx] = field;
    used.add(field);
  });
  return { map, ignored };
}

function isHeaderRow(cells) {
  if (cells.some((c) => /https?:|instagram\.com|youtube\.com/i.test(c))) return false;
  if (!cells.some((c) => norm(c) === "name")) return false;
  return Object.keys(mapHeaders(cells).map).length >= 3;
}

function status(v, heading) {
  const s = String(v).toLowerCase().trim();
  if (/^(yes|y|true|1|done|✓|✔)$/.test(s)) return /shortlist|select/.test(norm(heading)) ? "Selected" : "Executed";
  if (/\b(not|no|reject|declin|drop|cancel|pending)/.test(s)) return "";
  if (/live|executed|posted|done|complete|published|delivered/.test(s)) return "Executed";
  if (/select|shortlist|confirm|approv|onboard|final/.test(s)) return "Selected";
  return "";
}
function gender(v) {
  const s = String(v).trim().toLowerCase();
  if (/^(f|female|woman|women|girl)/.test(s)) return "Female";
  if (/^(m|male|man|men|boy)/.test(s)) return "Male";
  return "";
}
export function niches(v) {
  const parts = clean(v).split(/\s*(?:,|\/|\||;|&|\+|\band\b)\s*/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    if (TIER_WORDS.test(p) || /^[\d.,%₹\s]+$/.test(p)) continue;
    let t = p.split(/\s+/).map((w) => (/^ai$/i.test(w) || (w.length > 1 && w === w.toUpperCase() && w.length <= 4) ? w.toUpperCase() : w.toLowerCase())).join(" ");
    t = NICHE_FIXES[t.toLowerCase()] || t;
    if (!out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out.join(", ");
}
export function city(v) {
  let s = clean(v).toLowerCase().replace(/\(.*?\)/g, " ").replace(/\s+/g, " ").trim();
  s = s.split(/\s*(?:,|\/|&|\band\b)\s*/).map((x) => x.trim()).filter(Boolean)[0] || "";
  s = CITY_TYPOS[s] || s;
  if (!s) return null;
  const c = s.length <= 3 ? s.toUpperCase() : titleCase(s);
  return { c, r: REGION_OF[s] || c };
}
function handleFromUrl(u) {
  const m = String(u).match(/instagram\.com\/([A-Za-z0-9._]+)/i) || String(u).match(/youtube\.com\/(@[A-Za-z0-9._-]+)/i);
  if (!m || /^(reel|reels|p|tv|stories|channel|c|user|watch|shorts)$/i.test(m[1])) return "";
  return m[1].startsWith("@") ? m[1] : "@" + m[1];
}

// One CSV row -> partial creator record (plus counters for the preview).
function rowToRecord(cells, map, tab, stats) {
  const rec = {};
  let addr = "", nicheCell = "";
  const rates = {};
  for (const [idx, field] of Object.entries(map)) {
    const raw = cells[idx];
    if (blank(raw)) continue;
    const v = clean(raw);
    if (NUMBER_FIELDS.has(field)) {
      if (RATE_FIELDS.has(field) && otherCurrency(v)) { stats.currency++; continue; }
      const n = toNumber(v);
      if (n != null) (RATE_FIELDS.has(field) ? rates : rec)[field] = n;
      continue;
    }
    switch (field) {
      case "st": { const s = status(v, cells[idx]); if (s) rec.st = s; break; }
      case "g": { const g = gender(v); if (g) rec.g = g; break; }
      case "ni": nicheCell = v; break;
      case "cp": rec.cp = [v]; break;
      case "addr": addr = v; break;
      case "c": { const x = city(v); if (x) { rec.c = x.c; rec.r = x.r; rec.cs = "Recorded"; } break; }
      case "u": {
        const at = v.match(/\(@([A-Za-z0-9._]+)\)/);
        if (/^https?:\/\//i.test(v)) rec.u = v;
        else if (/\.(com|in)\//i.test(v)) rec.u = "https://" + v.replace(/^\/+/, "");
        else if (at) rec.h = "@" + at[1];
        else if (/^@?[A-Za-z0-9._]+$/.test(v)) rec.h = rec.h || (v.startsWith("@") ? v : "@" + v);
        break;
      }
      case "h": rec.h = handleFromUrl(v) || (v.startsWith("@") ? v : "@" + v.replace(/\s+/g, "")); break;
      case "lv": if (/^https?:\/\//i.test(v)) rec.lv = v; break;
      case "p": rec.p = /you|yt/i.test(v) ? "YouTube" : /insta|ig/i.test(v) ? "Instagram" : v; break;
      case "n": rec.n = v; break;
      default: rec[field] = v;
    }
  }

  // A number in the Niche column means this row's columns are shifted: don't trust its numbers.
  if (nicheCell && /^[\d.,%₹\s]+$/.test(nicheCell)) {
    delete rec.f; delete rec.v;
    for (const k of Object.keys(rates)) delete rates[k];
    stats.misaligned++;
  } else {
    Object.assign(rec, rates);
    const ni = niches(nicheCell);
    if (ni) { rec.ni = ni; rec.ns = "Recorded"; }
  }

  if (!rec.h && rec.u) rec.h = handleFromUrl(rec.u);
  if (!rec.u && rec.h && (!rec.p || rec.p === "Instagram")) rec.u = `https://www.instagram.com/${rec.h.replace(/^@/, "")}/`;
  if (!rec.p && rec.u) rec.p = /youtu/i.test(rec.u) ? "YouTube" : /instagram/i.test(rec.u) ? "Instagram" : "";
  if (!rec.p && rec.h) rec.p = "Instagram";
  if (!rec.c && addr) {
    const a = addr.toLowerCase();
    const hit = KNOWN_CITIES.find((k) => new RegExp(`\\b${k}\\b`).test(a));
    if (hit) { const x = city(hit); rec.c = x.c; rec.r = x.r; rec.cs = "From address"; }
  }
  if (!rec.ni && tab?.niche) { rec.ni = tab.niche; rec.ns = "From tab name"; }
  if (!rec.r && tab?.region) rec.r = tab.region;
  if (!rec.n && !rec.h && !rec.u) return null;
  if (!rec.n) rec.n = (rec.h || "").replace(/^@/, "");
  return rec;
}

const keyOf = (r) => (r.h || r.u || r.n || "").toLowerCase();

// Merge a row into the running set: later non-empty values win, except that niches and
// campaigns add up, "went live" is never downgraded, and a typed-in city beats a worked-out one.
// (The upload API applies the same rules against what's already saved.)
function merge(into, rec) {
  for (const [k, v] of Object.entries(rec)) {
    if (k === "cp" || k === "sh") into[k] = [...new Set([...(into[k] || []), ...v])];
    else if (k === "ni") into.ni = niches([into.ni, v].filter(Boolean).join(", "));
    else if (k === "ns" && into.ns === "Recorded") continue;
    else if (k === "st" && into.st === "Executed") continue;
    else if ((k === "c" || k === "cs" || k === "r") && into.cs === "Recorded" && rec.cs !== "Recorded") continue;
    else into[k] = v;
  }
}

// opts.tab: { niche, region } used when a row has none (see tabInfo)
export async function parseFile(file, { tab } = {}) {
  const empty = { name: file.name, rows: 0, records: [], skipped: 0, tables: [], currency: 0, misaligned: 0, errors: [] };
  let text;
  try { text = await file.text(); } catch (err) { return { ...empty, errors: [err] }; }
  const res = Papa.parse(text, { skipEmptyLines: "greedy" });
  const rows = res.data.map((r) => r.map((c) => String(c ?? "")));
  const stats = { currency: 0, misaligned: 0 };
  const tables = [], records = [];
  let map = null, skipped = 0, dataRows = 0;
  for (const cells of rows) {
    if (!cells.some((c) => clean(c))) continue;
    if (!map || isHeaderRow(cells)) {
      const m = mapHeaders(cells);
      map = m.map;
      tables.push({ fields: Object.entries(m.map).map(([i, f]) => [clean(cells[i]), f]), ignored: m.ignored, rows: 0 });
      continue;
    }
    dataRows++;
    const r = rowToRecord(cells, map, tab, stats);
    if (r) { records.push(r); tables[tables.length - 1].rows++; } else skipped++;
  }
  const sheet = sheetName(file.name);
  for (const r of records) r.sh = [sheet];
  return { name: file.name, rows: dataRows, records, skipped, tables, ...stats, errors: res.errors.slice(0, 3) };
}

// "Influencer Data - CampnAI - Tech.csv" -> "Influencer Data - CampnAI - Tech"
export const sheetName = (fileName) => String(fileName).replace(/\.csv$/i, "").trim().slice(0, 200);

export function combine(parsed) {
  const byKey = new Map();
  for (const p of parsed) for (const r of p.records) {
    const k = keyOf(r);
    if (!byKey.has(k)) byKey.set(k, {});
    merge(byKey.get(k), r);
  }
  return [...byKey.values()];
}

export function templateCsv() {
  return Papa.unparse([TEMPLATE_HEADERS, TEMPLATE_ROW]);
}
