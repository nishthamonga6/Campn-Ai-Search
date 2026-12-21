// Loads data/creators.json into MongoDB (replaces the "creators" collection).
// Usage: npm run seed            (reads MONGODB_URI from .env.local)
//        npm run seed -- path/to/other.json
import { readFile } from "node:fs/promises";
import { MongoClient } from "mongodb";

const file = process.argv[2] || new URL("../data/creators.json", import.meta.url);
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "campnai";
if (!uri) { console.error("MONGODB_URI is not set (put it in .env.local)"); process.exit(1); }

const data = JSON.parse(await readFile(file, "utf8"));
if (!Array.isArray(data)) { console.error("Expected a JSON array of creators"); process.exit(1); }
const docs = data.map((c, i) => ({ ...c, _i: i })); // _i keeps the original "best known first" order

const client = new MongoClient(uri);
try {
  await client.connect();
  const col = client.db(dbName).collection("creators");
  await col.deleteMany({});
  const r = await col.insertMany(docs);
  await col.createIndex({ _i: 1 });
  console.log(`Inserted ${r.insertedCount} creators into ${dbName}.creators`);
} finally {
  await client.close();
}
