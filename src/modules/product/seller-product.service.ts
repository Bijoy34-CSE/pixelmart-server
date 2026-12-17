import { Types } from "mongoose";
import { Product } from "./product.model";
import { Category } from "../category/category.model";
import { storage } from "../../config/storage";
import { ALLOWED_FILE_EXTENSIONS } from "./product.constants";
import { CreateProductPayload, UpdateProductPayload } from "./product.validation";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";

// changing any of these sends the product back to the admin for review
const REVIEW_FIELDS = [
  "name",
  "category",
  "shortDescription",
  "description",
  "thumbnail",
  "previewImages",
  "file",
  "fileType",
] as const;

const sellerFolder = (sellerId: string) => `products/${sellerId}/`;

const assertValidId = (id: string) => {
  if (!Types.ObjectId.isValid(id)) throw new AppError(400, "Invalid product id");
};

const createUploadUrl = async (sellerId: string, fileName: string) => {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_FILE_EXTENSIONS.includes(extension)) {
    throw new AppError(400, `.${extension} files aren't supported. Zip the file and upload the .zip instead.`);
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-80);
  const key = `${sellerFolder(sellerId)}${Date.now()}-${safeName}`;

  const { data, error } = await storage.createSignedUploadUrl(key);
  if (error || !data) throw new AppError(502, "Couldn't prepare the upload, please try again");

  return { key, signedUrl: data.signedUrl };
};

// the client uploads straight to storage, so confirm the file really landed before saving
const assertFileUploaded = async (sellerId: string, key: string) => {
  if (!key.startsWith(sellerFolder(sellerId))) {
    throw new AppError(403, "That file doesn't belong to your account");
  }

  const folder = key.slice(0, key.lastIndexOf("/"));
  const name = key.slice(key.lastIndexOf("/") + 1);
  const { data } = await storage.list(folder, { search: name });

  if (!data?.some((file) => file.name === name)) {
    throw new AppError(400, "The product file hasn't finished uploading");
  }
};

const assertActiveCategory = async (categoryId: string) => {
  const exists = await Category.exists({ _id: categoryId, isActive: true });
  if (!exists) throw new AppError(400, "Pick one of the available categories");
};

const removeStoredFile = async (key?: string) => {
  // seeded products share one sample file, so never delete it
  if (!key || key.startsWith("samples/")) return;
  await storage.remove([key]).catch(() => null);
};

const createProduct = async (sellerId: string, payload: CreateProductPayload) => {
  await Promise.all([assertFileUploaded(sellerId, payload.file.key), assertActiveCategory(payload.category)]);

  // status is always pending here; sellers can never approve their own products
  const product = await Product.create({
    ...payload,
    discountPrice: payload.discountPrice ?? undefined,
    seller: sellerId,
    status: "pending",
  });

  return { _id: product._id, slug: product.slug, status: product.status };
};

const listMyProducts = async (sellerId: string, status: string | undefined, page: number, limit: number) => {
  const filter: Record<string, unknown> = { seller: sellerId };
  if (status) filter.status = status;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .select("name slug thumbnail price discountPrice finalPrice status rejectionReason totalSales averageRating reviewCount category createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("category", "name slug")
      .lean(),
    Product.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const getMyProduct = async (sellerId: string, productId: string) => {
  assertValidId(productId);
  const product = await Product.findOne({ _id: productId, seller: sellerId })
    .select("+file")
    .populate("category", "name slug")
    .lean();
  if (!product) throw new AppError(404, "Product not found");
  return product;
};

const updateProduct = async (sellerId: string, productId: string, payload: UpdateProductPayload) => {
  assertValidId(productId);
  const product = await Product.findOne({ _id: productId, seller: sellerId }).select("+file");
  if (!product) throw new AppError(404, "Product not found");

  const { updateNote, ...changes } = payload;

  if (changes.file && changes.file.key !== product.file?.key) {
    await assertFileUploaded(sellerId, changes.file.key);
  }
  if (changes.category) await assertActiveCategory(changes.category);

  const oldFileKey = product.file?.key;

  const needsReview =
    product.status === "rejected" ||
    REVIEW_FIELDS.some((field) => {
      if (!(field in changes)) return false;
      return JSON.stringify(changes[field]) !== JSON.stringify(field === "category" ? product.category?.toString() : product.get(field));
    });

  Object.assign(product, {
    ...changes,
    ...(changes.discountPrice === null && { discountPrice: undefined }),
  });

  if (needsReview && product.status !== "archived") {
    product.status = "pending";
    product.rejectionReason = undefined;
    product.approvedAt = undefined;
  }

  if (updateNote) product.updates.push({ note: updateNote, createdAt: new Date() });

  await product.save();

  if (changes.file && oldFileKey !== changes.file.key) await removeStoredFile(oldFileKey);

  return { _id: product._id, status: product.status, sentForReview: needsReview };
};

const toggleArchive = async (sellerId: string, productId: string) => {
  assertValidId(productId);
  const product = await Product.findOne({ _id: productId, seller: sellerId });
  if (!product) throw new AppError(404, "Product not found");

  // restoring goes back through review instead of straight to the store
  product.status = product.status === "archived" ? "pending" : "archived";
  await product.save();
  return { _id: product._id, status: product.status };
};

const deleteProduct = async (sellerId: string, productId: string) => {
  assertValidId(productId);
  const product = await Product.findOne({ _id: productId, seller: sellerId }).select("+file");
  if (!product) throw new AppError(404, "Product not found");

  // buyers keep access to what they paid for, so sold products are archived, not deleted
  if (product.totalSales > 0) {
    product.status = "archived";
    await product.save();
    return { archived: true };
  }

  await product.deleteOne();
  await removeStoredFile(product.file?.key);
  return { deleted: true };
};

export const SellerProductService = {
  createUploadUrl,
  createProduct,
  listMyProducts,
  getMyProduct,
  updateProduct,
  toggleArchive,
  deleteProduct,
};