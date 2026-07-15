const { MongoClient } = require("mongodb");

const uri = process.env.MONGO_URI;
const dbName = process.env.DB_NAME || "church";

let client;
let db;

async function connectDB() {
  if (db) return db;
  client = new MongoClient(uri);
  await client.connect();
  db = client.db(dbName);
  console.log(`Connected to MongoDB (${dbName})`);
  await ensureIndexes(db);
  return db;
}

// Audit logs are short-lived: MongoDB automatically deletes each document
// 48 hours after its `timestamp` field, so no manual cleanup job is needed.
const AUDIT_LOG_TTL_SECONDS = 48 * 60 * 60;

async function ensureIndexes(database) {
  try {
    await database
      .collection("audit_logs")
      .createIndex({ timestamp: 1 }, { expireAfterSeconds: AUDIT_LOG_TTL_SECONDS, name: "audit_logs_ttl" });
    console.log(`Audit logs will auto-delete ${AUDIT_LOG_TTL_SECONDS / 3600}h after creation.`);
  } catch (err) {
    console.error("Failed to set up audit log TTL index:", err.message);
  }
}

function getDB() {
  if (!db) throw new Error("Database not connected. Call connectDB() first.");
  return db;
}

async function closeDB() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

module.exports = { connectDB, getDB, closeDB };
