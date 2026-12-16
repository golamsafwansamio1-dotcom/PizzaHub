
import "dotenv/config";

import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is missing in environment variables");
}

// Shared MongoDB Client
export const mongoClient = new MongoClient(uri);

let db;
let connectionPromise;

const connectDB = async () => {
  try {
    if (db) {
      return db;
    }

    if (!connectionPromise) {
      connectionPromise = (async () => {
        await mongoClient.connect();

        const database = mongoClient.db("pizzaHub");

        await database.command({ ping: 1 });

        console.log("MongoDB Connected Successfully!");

        db = database;

        return db;
      })();
    }

    return await connectionPromise;
  } catch (error) {
    connectionPromise = null;
    db = null;

    console.error("MongoDB Connection Failed:", error.message);

    throw error;
  }
};

const getDB = () => {
  if (!db) {
    throw new Error("Database is not connected yet!");
  }

  return db;
};

export { connectDB, getDB };

