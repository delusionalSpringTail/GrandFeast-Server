import { MongoClient } from "mongodb";
import { env } from "./env.js";

/**
 * Cached MongoDB client — one connection promise reused across requests
 * and Vercel cold starts. Importing this module never connects; the first
 * getDb() call does (lazy), so app import/smoke tests need no live DB.
 * A failed connect clears the cache so the next request retries instead
 * of being poisoned forever.
 */
let clientPromise = null;
let indexesPromise = null;

export function getMongoClient() {
  if (!env.mongodbUri) {
    return Promise.reject(new Error("MONGODB_URI is not configured"));
  }
  if (!clientPromise) {
    const client = new MongoClient(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    clientPromise = client.connect().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

export async function getDb() {
  const client = await getMongoClient();
  return client.db(env.dbName);
}

/** Existing collections keep their names; categories/reviews are new. */
export async function getCollections() {
  const db = await getDb();
  return {
    db,
    users: db.collection("user"),
    services: db.collection("services"), // catering packages
    bookings: db.collection("booking"),
    payments: db.collection("payments"),
    categories: db.collection("categories"),
    reviews: db.collection("reviews"),
  };
}

export async function ensureIndexes() {
  if (!indexesPromise) {
    indexesPromise = (async () => {
      const c = await getCollections();
      await Promise.all([
        c.categories.createIndex({ name: 1 }, { unique: true }),
        c.services.createIndex({ managerId: 1, isDeleted: 1 }),
        c.services.createIndex({ categoryId: 1, visible: 1 }),
        c.services.createIndex({ name: "text", description: "text" }),
        c.bookings.createIndex({ customerId: 1, createdAt: -1 }),
        c.bookings.createIndex({ managerId: 1, status: 1 }),
        c.bookings.createIndex({ packageId: 1 }),
        c.payments.createIndex({ bookingId: 1, status: 1 }),
        c.payments.createIndex({ transactionId: 1 }, { unique: true, sparse: true }),
        c.payments.createIndex({ stripeSessionId: 1 }, { unique: true, sparse: true }),
        c.reviews.createIndex({ bookingId: 1 }, { unique: true }),
        c.users.createIndex({ email: 1 }, { unique: true, sparse: true }),
      ]);
    })().catch((err) => {
      indexesPromise = null;
      throw err;
    });
  }
  return indexesPromise;
}

export async function pingDb() {
  const db = await getDb();
  await db.command({ ping: 1 });
  return true;
}
