import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "campnai";

// Reuse one client across hot reloads (dev) and warm serverless invocations (Vercel).
const g = globalThis;

export async function getDb() {
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._mongoClientPromise) {
    g._mongoClientPromise = new MongoClient(uri, { maxPoolSize: 10 }).connect();
  }
  const client = await g._mongoClientPromise;
  return client.db(dbName);
}
