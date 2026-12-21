import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const creators = await db
      .collection("creators")
      .find({}, { projection: { _id: 0, _i: 0 } })
      .sort({ _i: 1 })
      .toArray();
    return NextResponse.json(creators, {
      headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=3600" },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not load creators" }, { status: 500 });
  }
}
