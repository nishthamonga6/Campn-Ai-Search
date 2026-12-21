import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

// Lists every uploaded sheet with how many creators came from it and when it was last uploaded.
export async function GET() {
  try {
    const db = await getDb();
    const [counts, saved] = await Promise.all([
      db.collection("creators").aggregate([
        { $unwind: "$sh" },
        { $group: { _id: "$sh", creators: { $sum: 1 } } },
      ]).toArray(),
      db.collection("sheets").find({}).toArray(),
    ]);
    const uploadedAt = new Map(saved.map((s) => [s._id, s.uploadedAt]));
    const sheets = counts
      .map((c) => ({ name: c._id, creators: c.creators, uploadedAt: uploadedAt.get(c._id) ?? null }))
      .sort((a, b) => (b.uploadedAt ?? "").localeCompare(a.uploadedAt ?? "") || a.name.localeCompare(b.name));
    return Response.json({ sheets }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("GET /api/sheets failed", e);
    return Response.json({ error: "Could not load sheets" }, { status: 500 });
  }
}
