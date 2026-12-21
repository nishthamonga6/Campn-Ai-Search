import { getDb } from "@/lib/mongodb";
import { sanitize } from "@/lib/creators";

export const dynamic = "force-dynamic";

const MAX_RECORDS_PER_REQUEST = 1000;

// Receives creators parsed from CSV in the browser, in batches.
// body: { mode: "merge" | "replace", first: bool, last: bool, records: [...], sheets: ["sheet name", ...] (with last) }
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  const mode = body?.mode === "replace" ? "replace" : "merge";
  const records = Array.isArray(body?.records) ? body.records : [];
  if (records.length > MAX_RECORDS_PER_REQUEST) {
    return Response.json({ error: `Send at most ${MAX_RECORDS_PER_REQUEST} creators per request.` }, { status: 413 });
  }

  try {
    const db = await getDb();
    const col = db.collection("creators");
    if (body.first) {
      await col.createIndex({ key: 1 }, { unique: true });
      if (mode === "replace") await Promise.all([col.deleteMany({}), db.collection("sheets").deleteMany({})]);
    }

    const base = Date.now() * 1000;
    const ops = [];
    // Update pipeline so the merge rules can look at what's already saved:
    // campaigns add up, "went live" is never downgraded, and a typed-in city beats one read from an address.
    const lit = (v) => ({ $literal: v });
    records.forEach((r, i) => {
      const s = sanitize(r);
      if (!s) return;
      const { cp = [], sh = [], st, c, cs, r: region, ni, ns, ...fields } = s.data;
      const set = {};
      for (const [k, v] of Object.entries(fields)) set[k] = lit(v);
      if (st) set.st = { $cond: [{ $eq: ["$st", "Executed"] }, "Executed", lit(st)] };
      if (c || cs || region) {
        const keepCity = { $and: [{ $eq: ["$cs", "Recorded"] }, { $ne: [lit(cs ?? ""), "Recorded"] }] };
        if (c) set.c = { $cond: [keepCity, "$c", lit(c)] };
        if (cs) set.cs = { $cond: [keepCity, "$cs", lit(cs)] };
        if (region) set.r = { $cond: [keepCity, "$r", lit(region)] };
      }
      if (ni) {
        // niches add up: "a, b" + "b, c" -> "a, b, c"
        const parts = ni.split(", ").filter(Boolean);
        set.ni = {
          $let: {
            vars: { all: { $concatArrays: [{ $filter: { input: { $split: [{ $ifNull: ["$ni", ""] }, ", "] }, cond: { $ne: ["$$this", ""] } } }, lit(parts)] } },
            in: {
              $reduce: {
                input: "$$all", initialValue: "",
                in: { $cond: [
                  { $in: ["$$this", { $split: ["$$value", ", "] }] }, "$$value",
                  { $cond: [{ $eq: ["$$value", ""] }, "$$this", { $concat: ["$$value", ", ", "$$this"] }] },
                ] },
              },
            },
          },
        };
        if (ns) set.ns = { $cond: [{ $eq: ["$ns", "Recorded"] }, "Recorded", lit(ns)] };
      }
      set.cp = { $setUnion: [{ $ifNull: ["$cp", []] }, lit(cp)] };
      set.sh = { $setUnion: [{ $ifNull: ["$sh", []] }, lit(sh)] };
      set._i = { $ifNull: ["$_i", base + i] };
      ops.push({ updateOne: { filter: { key: s.key }, update: [{ $set: set }], upsert: true } });
    });

    let added = 0, updated = 0;
    if (ops.length) {
      const res = await col.bulkWrite(ops, { ordered: false });
      added = res.upsertedCount;
      updated = res.matchedCount;
    }
    if (body.last) {
      const now = new Date().toISOString();
      const sheets = Array.isArray(body.sheets)
        ? [...new Set(body.sheets.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 200)))].slice(0, 100)
        : [];
      if (sheets.length) {
        await db.collection("sheets").bulkWrite(sheets.map((name) => ({
          updateOne: { filter: { _id: name }, update: { $set: { uploadedAt: now } }, upsert: true },
        })));
      }
      await db.collection("meta").updateOne(
        { _id: "creators" },
        { $set: { updatedAt: now } },
        { upsert: true }
      );
    }
    return Response.json({ added, updated, skipped: records.length - ops.length });
  } catch (e) {
    console.error("POST /api/upload failed", e);
    return Response.json({ error: "Saving to the database failed." }, { status: 500 });
  }
}
