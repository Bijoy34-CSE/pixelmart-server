import { Request, Response } from "express";
import { Types } from "mongoose";
import { Product } from "./product.model";
import AppError from "../../utils/AppError";
import { sendResponse } from "../../utils/sendResponse";

const MAX_COMPARE = 3;
const FIELDS =
  "name slug thumbnail shortDescription price discountPrice finalPrice fileType fileSize tags averageRating reviewCount totalSales category seller previewImages updates createdAt updatedAt";

const compare = async (req: Request, res: Response) => {
  const raw = typeof req.query.ids === "string" ? req.query.ids : "";
  const ids = [...new Set(raw.split(",").map((id) => id.trim()).filter(Boolean))];

  if (ids.length === 0 || ids.length > MAX_COMPARE) {
    throw new AppError(400, `Pick between 1 and ${MAX_COMPARE} products to compare`);
  }
  if (!ids.every((id) => Types.ObjectId.isValid(id))) throw new AppError(400, "Invalid product id");

  const products = await Product.find({ _id: { $in: ids }, status: "approved" })
    .select(FIELDS)
    .populate("category", "name slug")
    .populate("seller", "name image sellerVerification.status")
    .lean();

  // keep the order the shopper picked, and send counts instead of whole arrays
  const data = ids
    .map((id) => products.find((p) => p._id.toString() === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map(({ previewImages, updates, ...product }) => ({
      ...product,
      previewCount: previewImages?.length ?? 0,
      updateCount: updates?.length ?? 0,
      lastUpdateAt: updates?.length ? updates[updates.length - 1].createdAt : null,
    }));

  sendResponse(res, { statusCode: 200, message: "Products ready to compare", data });
};

export const ProductCompareController = { compare };