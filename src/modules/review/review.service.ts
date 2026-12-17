import { Types } from "mongoose";
import { Review } from "./review.model";
import { Product } from "../product/product.model";
import { Order } from "../order/order.model";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";

const assertValidId = (id: string, label = "id") => {
  if (!Types.ObjectId.isValid(id)) throw new AppError(400, `Invalid ${label}`);
};

// rating and count always come from the published reviews, so removed ones stop counting right away
const refreshProductRating = async (productId: Types.ObjectId | string) => {
  const id = new Types.ObjectId(productId);
  const [result] = await Review.aggregate([
    { $match: { product: id, status: "published" } },
    { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);

  await Product.updateOne(
    { _id: id },
    {
      averageRating: result ? Math.round(result.average * 10) / 10 : 0,
      reviewCount: result?.count ?? 0,
    }
  );
};

const hasPurchased = (buyerId: string, productId: string) =>
  Order.exists({ buyer: buyerId, paymentStatus: "paid", "items.product": new Types.ObjectId(productId) });

const getProductReviews = async (productId: string, page: number, limit: number) => {
  assertValidId(productId, "product id");
  const product = new Types.ObjectId(productId);
  const filter = { product, status: "published" as const };

  const [items, total, distribution] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("buyer", "name image")
      .select("rating comment createdAt updatedAt buyer")
      .lean(),
    Review.countDocuments(filter),
    Review.aggregate([{ $match: filter }, { $group: { _id: "$rating", count: { $sum: 1 } } }]),
  ]);

  // 5 to 1 stars, zeros included, so the breakdown bars always render
  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: distribution.find((row) => row._id === stars)?.count ?? 0,
  }));

  return { items, breakdown, meta: buildMeta(page, limit, total) };
};

const getLatestReviews = () =>
  Review.find({ status: "published" })
    .sort({ createdAt: -1 })
    .limit(8)
    .populate("buyer", "name image")
    .populate("product", "name slug")
    .select("rating comment createdAt buyer product")
    .lean();

const getEligibility = async (userId: string, role: string, productId: string) => {
  assertValidId(productId, "product id");
  const existing = await Review.findOne({ product: productId, buyer: userId })
    .select("rating comment status moderationReason createdAt")
    .lean();

  const purchased = role === "buyer" ? Boolean(await hasPurchased(userId, productId)) : false;

  return { canReview: purchased && !existing, hasPurchased: purchased, review: existing };
};

const createReview = async (buyerId: string, payload: { product: string; rating: number; comment: string }) => {
  const product = await Product.findById(payload.product).select("seller");
  if (!product) throw new AppError(404, "Product not found");
  if (product.seller.toString() === buyerId) throw new AppError(403, "You can't review your own product");

  if (!(await hasPurchased(buyerId, payload.product))) {
    throw new AppError(403, "Only buyers who purchased this product can review it");
  }

  const exists = await Review.exists({ product: payload.product, buyer: buyerId });
  if (exists) throw new AppError(409, "You've already reviewed this product. Edit your review instead.");

  const review = await Review.create({ ...payload, buyer: buyerId, seller: product.seller });
  await refreshProductRating(product._id);
  return review;
};

const updateReview = async (buyerId: string, reviewId: string, payload: { rating?: number; comment?: string }) => {
  assertValidId(reviewId, "review id");
  const review = await Review.findOne({ _id: reviewId, buyer: buyerId });
  if (!review) throw new AppError(404, "Review not found");
  if (review.status === "removed") throw new AppError(403, "This review was removed by a moderator");

  Object.assign(review, payload);
  await review.save();
  await refreshProductRating(review.product);
  return review;
};

const deleteReview = async (buyerId: string, reviewId: string) => {
  assertValidId(reviewId, "review id");
  const review = await Review.findOneAndDelete({ _id: reviewId, buyer: buyerId });
  if (!review) throw new AppError(404, "Review not found");
  await refreshProductRating(review.product);
};

const getMyReviews = (buyerId: string) =>
  Review.find({ buyer: buyerId })
    .sort({ createdAt: -1 })
    .populate("product", "name slug thumbnail")
    .lean();

const getSellerReviews = async (
  sellerId: string,
  filters: { product?: string; rating?: number },
  page: number,
  limit: number
) => {
  const filter: Record<string, unknown> = { seller: sellerId, status: "published" as const };
  if (filters.product && Types.ObjectId.isValid(filters.product)) filter.product = filters.product;
  if (filters.rating) filter.rating = filters.rating;

  const [items, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("buyer", "name image")
      .populate("product", "name slug thumbnail")
      .lean(),
    Review.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const getAllReviews = async (status: string | undefined, page: number, limit: number) => {
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;

  const [items, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("buyer", "name email image")
      .populate("product", "name slug thumbnail")
      .lean(),
    Review.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const removeReview = async (reviewId: string, reason: string) => {
  assertValidId(reviewId, "review id");
  const review = await Review.findOneAndUpdate(
    { _id: reviewId, status: "published" },
    { status: "removed", moderationReason: reason, removedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!review) throw new AppError(404, "Review not found or already removed");
  await refreshProductRating(review.product);
  return review;
};

export const ReviewService = {
  getProductReviews,
  getLatestReviews,
  getEligibility,
  createReview,
  updateReview,
  deleteReview,
  getMyReviews,
  getSellerReviews,
  getAllReviews,
  removeReview,
};