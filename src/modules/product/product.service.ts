import { SortOrder } from "mongoose";
import { Product } from "./product.model";
import { ProductQuery } from "./product.validation";
import { ProductSort } from "./product.constants";
import { Category } from "../category/category.model";
import { User } from "../user/user.model";
import AppError from "../../utils/AppError";
import { escapeRegex } from "../../utils/escapeRegex";

const sortMap: Record<ProductSort, Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  price_asc: { finalPrice: 1, createdAt: -1 },
  price_desc: { finalPrice: -1, createdAt: -1 },
  popular: { totalSales: -1, averageRating: -1 },
};

// fields a product card needs; keeps list responses small
const CARD_FIELDS =
  "name slug thumbnail price discountPrice finalPrice fileType averageRating reviewCount totalSales category seller createdAt";

const getPublicProducts = async (query: ProductQuery) => {
    // built step by step from the query string, so a loose shape is easier here
  const filter: Record<string, any> = { status: "approved" };

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");

    // let people search by creator name and asset type too, not just product text
    const [sellers, categories] = await Promise.all([
      User.find({ name: pattern }).select("_id").lean(),
      Category.find({ name: pattern }).select("_id").lean(),
    ]);

    filter.$or = [
      { name: pattern },
      { shortDescription: pattern },
      { description: pattern },
      { tags: pattern },
      { fileType: pattern },
      { seller: { $in: sellers.map((s) => s._id) } },
      { category: { $in: categories.map((c) => c._id) } },
    ];
  }

  if (query.category) {
    const category = await Category.findOne({ slug: query.category }).select("_id").lean();
    if (!category) {
      return { items: [], meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 } };
    }
    filter.category = category._id;
  }

  if (query.minPrice != null || query.maxPrice != null) {
    filter.finalPrice = {};
    if (query.minPrice != null) filter.finalPrice.$gte = query.minPrice;
    if (query.maxPrice != null) filter.finalPrice.$lte = query.maxPrice;
  }

  if (query.rating) filter.averageRating = { $gte: query.rating };

  if (query.fileType) {
    filter.fileType = { $in: query.fileType.split(",").map((type) => type.trim()) };
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .select(CARD_FIELDS)
      .sort(sortMap[query.sort])
      .skip(skip)
      .limit(query.limit)
      .populate("category", "name slug")
      .populate("seller", "name image sellerVerification.status")
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

const getFeaturedProducts = () =>
  Product.find({ status: "approved" })
    .select(CARD_FIELDS)
    .sort({ averageRating: -1, reviewCount: -1, createdAt: -1 })
    .limit(6)
    .populate("category", "name slug")
    .populate("seller", "name image sellerVerification.status")
    .lean();

// best sellers first; ties fall back to rating and then newest
const getTrendingProducts = () =>
  Product.find({ status: "approved" })
    .select(CARD_FIELDS)
    .sort({ totalSales: -1, averageRating: -1, createdAt: -1 })
    .limit(4)
    .populate("category", "name slug")
    .populate("seller", "name image sellerVerification.status")
    .lean();

const getProductBySlug = async (slug: string) => {
  const product = await Product.findOne({ slug, status: "approved" })
    .populate("category", "name slug")
    .populate("seller", "name image bio createdAt sellerVerification.status")
    .lean();

  if (!product) throw new AppError(404, "Product not found");
  return product;
};
// same category first; tops up with newest products when a category is small
const getRelatedProducts = async (slug: string) => {
  const product = await Product.findOne({ slug, status: "approved" }).select("category").lean();
  if (!product) return [];

  const related = await Product.find({
    status: "approved",
    category: product.category,
    _id: { $ne: product._id },
  })
    .select(CARD_FIELDS)
    .sort({ totalSales: -1, createdAt: -1 })
    .limit(4)
    .populate("category", "name slug")
    .populate("seller", "name image sellerVerification.status")
    .lean();

  if (related.length < 4) {
    const extra = await Product.find({
      status: "approved",
      _id: { $nin: [product._id, ...related.map((p) => p._id)] },
    })
      .select(CARD_FIELDS)
      .sort({ createdAt: -1 })
      .limit(4 - related.length)
      .populate("category", "name slug")
      .populate("seller", "name image sellerVerification.status")
      .lean();
    related.push(...extra);
  }

  return related;
};

export const ProductService = {
  getPublicProducts,
  getFeaturedProducts,
  getTrendingProducts,
  getProductBySlug,
  getRelatedProducts,
};