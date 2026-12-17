import { Types } from "mongoose";
import { Product } from "./product.model";
import { User } from "../user/user.model";
import { storage } from "../../config/storage";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";
import { escapeRegex } from "../../utils/escapeRegex";

const listAll = async (filters: { status?: string; search?: string }, page: number, limit: number) => {
  const filter: Record<string, unknown> = {};
  if (filters.status) filter.status = filters.status;
  if (filters.search) {
    const pattern = new RegExp(escapeRegex(filters.search), "i");
    const sellers = await User.find({ name: pattern }).select("_id").lean();
    filter.$or = [{ name: pattern }, { seller: { $in: sellers.map((s) => s._id) } }];
  }

  const [items, total] = await Promise.all([
    Product.find(filter)
      .select("name slug thumbnail price finalPrice status rejectionReason totalSales seller category createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("seller", "name email")
      .populate("category", "name")
      .lean(),
    Product.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

// the public route only shows approved products; admins need to see pending ones in full
const getById = async (productId: string) => {
  if (!Types.ObjectId.isValid(productId)) throw new AppError(400, "Invalid product id");
  const product = await Product.findById(productId)
    .populate("seller", "name email image")
    .populate("category", "name")
    .lean();
  if (!product) throw new AppError(404, "Product not found");
  return product;
};

const moderate = async (productId: string, action: "approve" | "reject" | "archive", reason?: string) => {
  if (!Types.ObjectId.isValid(productId)) throw new AppError(400, "Invalid product id");

  const update =
    action === "approve"
      ? { $set: { status: "approved", approvedAt: new Date() }, $unset: { rejectionReason: "" } }
      : action === "reject"
        ? { $set: { status: "rejected", rejectionReason: reason }, $unset: { approvedAt: "" } }
        : { $set: { status: "archived" } };

  const product = await Product.findByIdAndUpdate(productId, update, { returnDocument: "after" })
    .select("name status rejectionReason")
    .lean();
  if (!product) throw new AppError(404, "Product not found");
  return product;
};

const remove = async (productId: string) => {
  if (!Types.ObjectId.isValid(productId)) throw new AppError(400, "Invalid product id");
  const product = await Product.findById(productId).select("+file totalSales");
  if (!product) throw new AppError(404, "Product not found");

  // keep sold products so buyers don't lose what they paid for
  if (product.totalSales > 0) {
    product.status = "archived";
    await product.save();
    return { archived: true };
  }

  await product.deleteOne();
  const key = product.file?.key;
  if (key && !key.startsWith("samples/")) await storage.remove([key]).catch(() => null);
  return { deleted: true };
};

export const AdminProductService = { listAll, getById, moderate, remove };