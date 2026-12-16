import mongoose from "mongoose";
import { config } from "./index";

// Vercel reuses warm functions, so we keep one connection promise around
// instead of opening a new connection on every request
let connectionPromise: Promise<typeof mongoose> | null = null;

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose;

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(config.mongoUri, {
      dbName: config.dbName,
    });
  }

  try {
    await connectionPromise;
  } catch (error) {
    connectionPromise = null; // let the next request try again
    throw error;
  }

  return mongoose;
};