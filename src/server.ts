import app from "./app";
import { config } from "./config";
import { connectDB } from "./config/db";

const start = async () => {
  try {
    await connectDB();
    console.log("MongoDB connected");

    app.listen(config.port, () => {
      console.log(`PixelMart server listening on port ${config.port}`);
    });
  } catch (error) {
    console.error("Could not connect to MongoDB", error);
    process.exit(1);
  }
};

start();