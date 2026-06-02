import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI || "mongodb://mongo:27017";
const dbName = process.env.MONGODB_DB || "wordpress";
const colName = process.env.MONGODB_COLLECTION || "posts";

// Reaproveita a conexão entre requests (evita reconectar a cada render)
let clientPromise = globalThis.__mongoClientPromise;
if (!clientPromise) {
  clientPromise = new MongoClient(uri).connect();
  globalThis.__mongoClientPromise = clientPromise;
}

export async function getPostsCollection() {
  const client = await clientPromise;
  return client.db(dbName).collection(colName);
}
