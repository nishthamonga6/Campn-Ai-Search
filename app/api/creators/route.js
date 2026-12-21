import { getDb } from "@/lib/mongodb";
import { normalize, bestKnownFirst } from "@/lib/creators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const [docs, meta] = await Promise.all([
      db.collection("creators").find({}, { projection: { _id: 0, key: 0 } }).toArray(),
      db.collection("meta").findOne({ _id: "creators" }),
    ]);
    const creators = docs.map(normalize).sort(bestKnownFirst).map(({ _i, ...c }) => c);
    return Response.json(
      { creators, updatedAt: meta?.updatedAt ?? null },
      { headers: { "Cache-Control": "no-store" } } // uploads must show up straight away
    );
  } catch (e) {
    console.error("GET /api/creators failed", e);
    return Response.json({ error: "Could not load creators" }, { status: 500 });
  }
}
