import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { Category } from "../modules/category/category.model";
import { slugify } from "../utils/slugify";

const categories = [
  { name: "UI Kits", icon: "layout-template", description: "Component libraries and design systems for Figma and code." },
  { name: "Website Templates", icon: "panels-top-left", description: "Landing pages and full site templates ready to launch." },
  { name: "Source Code", icon: "code-xml", description: "Starter kits, scripts and complete app source." },
  { name: "Graphics & Illustrations", icon: "palette", description: "Illustration packs, mockups and visual assets." },
  { name: "Icons & 3D", icon: "shapes", description: "Icon sets and 3D objects for product and marketing work." },
  { name: "E-books", icon: "book-open", description: "Guides and books from working designers and developers." },
  { name: "Presentation Templates", icon: "presentation", description: "Pitch decks and slide templates." },
  { name: "Fonts", icon: "type", description: "Display and text typefaces for any project." },
];

const run = async () => {
  await connectDB();

  // upsert by name, so running this twice never creates duplicates
  for (const category of categories) {
    await Category.updateOne(
      { name: category.name },
      { $setOnInsert: { ...category, slug: slugify(category.name), isActive: true } },
      { upsert: true }
    );
  }

  console.log(`Seeded ${categories.length} categories`);
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});