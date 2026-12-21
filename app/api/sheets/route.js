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

async function readName(req) {
  try {
    const body = await req.json();
    const clean = (x) => (typeof x === "string" ? x.trim().slice(0, 200) : "");
    return { name: clean(body?.name), newName: clean(body?.newName) };
  } catch {
    return {};
  }
}

const touch = (db) =>
  db.collection("meta").updateOne({ _id: "creators" }, { $set: { updatedAt: new Date().toISOString() } }, { upsert: true });

// Rename a sheet: body { name, newName }. Renaming onto an existing sheet merges the two.
export async function PATCH(req) {
  const { name, newName } = await readName(req);
  if (!name || !newName) return Response.json({ error: "Give the sheet's current and new name." }, { status: 400 });
  if (name === newName) return Response.json({ renamed: 0 });
  try {
    const db = await getDb();
    const res = await db.collection("creators").updateMany({ sh: name }, [
      { $set: { sh: { $setUnion: [{ $setDifference: ["$sh", [name]] }, [newName]] } } },
    ]);
    const sheets = db.collection("sheets");
    const old = await sheets.findOne({ _id: name });
    await sheets.deleteOne({ _id: name });
    await sheets.updateOne({ _id: newName }, { $max: { uploadedAt: old?.uploadedAt ?? "" } }, { upsert: true });
    await touch(db);
    return Response.json({ renamed: res.modifiedCount });
  } catch (e) {
    console.error("PATCH /api/sheets failed", e);
    return Response.json({ error: "Renaming the sheet failed." }, { status: 500 });
  }
}

// Delete a sheet: body { name }. Creators only in this sheet are deleted;
// creators also in other sheets stay, just without this sheet's name.
export async function DELETE(req) {
  const { name } = await readName(req);
  if (!name) return Response.json({ error: "Give the sheet's name." }, { status: 400 });
  try {
    const db = await getDb();
    const col = db.collection("creators");
    const gone = await col.deleteMany({ sh: { $size: 1, $all: [name] } });
    const kept = await col.updateMany({ sh: name }, { $pull: { sh: name } });
    await db.collection("sheets").deleteOne({ _id: name });
    await touch(db);
    return Response.json({ deleted: gone.deletedCount, kept: kept.modifiedCount });
  } catch (e) {
    console.error("DELETE /api/sheets failed", e);
    return Response.json({ error: "Deleting the sheet failed." }, { status: 500 });
  }
}
