import fs from "fs";
import path from "path";
import { storage } from "../config/storage";

// uploads the shared demo file that every seeded product points to
const run = async () => {
  const file = fs.readFileSync(path.join(__dirname, "data", "pixelmart-sample.zip"));

  const { error } = await storage.upload("samples/pixelmart-sample.zip", file, {
    contentType: "application/zip",
    upsert: true,
  });

  if (error) throw error;
  console.log("Sample file uploaded to samples/pixelmart-sample.zip");
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});