import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { config } from "../config";
import { User } from "../modules/user/user.model";
import { Category } from "../modules/category/category.model";
import { Product } from "../modules/product/product.model";
import products from "./data/products.json";
import { FILE_TYPES, ProductStatus } from "../modules/product/product.constants";
type DemoAccount = {
  name: string;
  email: string;
  password: string;
  role: "admin" | "seller" | "buyer";
  storeName?: string;
};

const accounts: DemoAccount[] = [
  { name: "PixelMart Admin", email: "admin@pixelmart.dev", password: "Admin@123", role: "admin" },
  { name: "Nadia Rahman", email: "seller@pixelmart.dev", password: "Seller@123", role: "seller", storeName: "Nadia Studio" },
  { name: "Arif Hossain", email: "arif@pixelmart.dev", password: "Seller@123", role: "seller", storeName: "Arif Codes" },
  { name: "Mira Chowdhury", email: "mira@pixelmart.dev", password: "Seller@123", role: "seller", storeName: "Mira Makes" },
  { name: "Tanvir Ahmed", email: "buyer@pixelmart.dev", password: "Buyer@123", role: "buyer" },
];

// go through Better Auth's own endpoint so passwords are hashed exactly the way it expects
const signUp = async (account: DemoAccount) => {
  const res = await fetch(`${config.authUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: config.authUrl },
    body: JSON.stringify({ name: account.name, email: account.email, password: account.password }),
  });

  if (res.ok) return "created";

  const body = await res.json().catch(() => null);
  if (body?.code === "USER_ALREADY_EXISTS" || res.status === 422) return "exists";
  throw new Error(`Sign up failed for ${account.email}: ${res.status} ${body?.message ?? ""}`);
};

const seedAccounts = async () => {
  for (const account of accounts) {
    const result = await signUp(account);

    const update: Record<string, unknown> = { role: account.role };
    if (account.storeName) {
      update.sellerApplication = {
        storeName: account.storeName,
        storeDescription: `${account.storeName} publishes digital assets on PixelMart.`,
        status: "approved",
        submittedAt: new Date(),
        reviewedAt: new Date(),
      };
    }

    await User.updateOne({ email: account.email }, { $set: update });
    console.log(`${account.email}: ${result}, role ${account.role}`);
  }
};

const buildDescription = (short: string, features: string[]) =>
  [short, "", "What's included:", ...features.map((f) => `- ${f}`), "", "Free updates for every buyer. Use it in unlimited personal and commercial projects."].join("\n");

const seedProducts = async () => {
  let created = 0;

  for (const item of products) {
    const exists = await Product.exists({ name: item.name });
    if (exists) continue;

    const [category, seller] = await Promise.all([
      Category.findOne({ name: item.category }).select("_id"),
      User.findOne({ email: item.seller }).select("_id"),
    ]);
    if (!category || !seller) {
      console.warn(`Skipped ${item.name}: missing category or seller`);
      continue;
    }

    await Product.create({
      name: item.name,
      category: category._id,
      seller: seller._id,
      shortDescription: item.shortDescription,
      description: buildDescription(item.shortDescription, item.features),
      thumbnail: `/seed/products/${item.key}-1.webp`,
      previewImages: [`/seed/products/${item.key}-2.webp`, `/seed/products/${item.key}-3.webp`],
      // every seeded product points at one shared sample file in private storage
      file: { key: "samples/pixelmart-sample.zip", originalName: `${item.key}.zip`, mimeType: "application/zip" },
      fileType: item.fileType as (typeof FILE_TYPES)[number],
      fileSize: item.fileSize,
      price: item.price,
      discountPrice: "discountPrice" in item ? item.discountPrice : undefined,
      tags: item.tags,
      status: item.status as ProductStatus,
      rejectionReason: "rejectionReason" in item ? item.rejectionReason : undefined,
      approvedAt: item.status === "approved" ? new Date() : undefined,
    });
    created++;
  }

  console.log(`Products: ${created} created, ${products.length - created} already there`);
};

const run = async () => {
  await connectDB();
  await seedAccounts();
  await seedProducts();
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});