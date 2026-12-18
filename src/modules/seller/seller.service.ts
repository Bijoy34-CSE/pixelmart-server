import { Types } from "mongoose";
import { User } from "../user/user.model";
import { Product } from "../product/product.model";
import { ApplyPayload } from "./seller.validation";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";

const CARD_FIELDS =
  "name slug thumbnail price discountPrice finalPrice fileType averageRating reviewCount totalSales category seller createdAt";

const apply = async (userId: string, payload: ApplyPayload) => {
  const user = await User.findById(userId).select("role sellerApplication").lean();
  if (!user) throw new AppError(404, "Account not found");
  if (user.role !== "buyer") throw new AppError(400, "Only buyer accounts can apply to sell");
  if (user.sellerApplication?.status === "pending") {
    throw new AppError(409, "Your application is already being reviewed");
  }

  const { agreeToTerms: _accepted, ...details } = payload;

  const application = {
    ...details,
    portfolioUrl: details.portfolioUrl || undefined,
    status: "pending",
    submittedAt: new Date(),
  };

  // $set replaces any older rejected application, so the reason from last time goes away
  await User.updateOne({ _id: userId }, { $set: { sellerApplication: application } });
  return application;
};

const getMyApplication = async (userId: string) => {
  const user = await User.findById(userId).select("role sellerApplication").lean();
  if (!user) throw new AppError(404, "Account not found");
  return { role: user.role, application: user.sellerApplication ?? null };
};

const listApplications = async (status: string | undefined, page: number, limit: number) => {
  const filter: Record<string, unknown> = { sellerApplication: { $exists: true } };
  if (status) filter["sellerApplication.status"] = status;

  const [items, total] = await Promise.all([
    User.find(filter)
      .select("name email image role status sellerApplication createdAt")
      .sort({ "sellerApplication.submittedAt": -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const reviewApplication = async (userId: string, action: "approve" | "reject", reason?: string) => {
  if (!Types.ObjectId.isValid(userId)) throw new AppError(400, "Invalid user id");

  const update =
    action === "approve"
      ? {
          $set: {
            role: "seller",
            "sellerApplication.status": "approved",
            "sellerApplication.reviewedAt": new Date(),
          },
          $unset: { "sellerApplication.rejectionReason": "" },
        }
      : {
          $set: {
            "sellerApplication.status": "rejected",
            "sellerApplication.rejectionReason": reason,
            "sellerApplication.reviewedAt": new Date(),
          },
        };

  // only a pending application from a buyer can be decided, so a double click can't flip it twice
  const user = await User.findOneAndUpdate(
    { _id: userId, role: "buyer", "sellerApplication.status": "pending" },
    update,
    { returnDocument: "after" }
  )
    .select("name email role sellerApplication")
    .lean();

  if (!user) throw new AppError(409, "This application isn't waiting for a decision anymore");
  return user;
};

const getPublicProfile = async (sellerId: string) => {
  if (!Types.ObjectId.isValid(sellerId)) throw new AppError(404, "Seller not found");
  const seller = new Types.ObjectId(sellerId);

  const profile = await User.findOne({ _id: seller, role: "seller", status: "active" })
    .select("name image bio createdAt sellerApplication.storeName sellerApplication.storeDescription sellerApplication.portfolioUrl sellerVerification.status")
    .lean();
  if (!profile) throw new AppError(404, "Seller not found");

  const [products, statsResult] = await Promise.all([
    Product.find({ seller, status: "approved" })
      .select(CARD_FIELDS)
      .sort({ totalSales: -1, createdAt: -1 })
      .populate("category", "name slug")
      .populate("seller", "name image sellerVerification.status")
      .lean(),
    Product.aggregate([
      { $match: { seller, status: "approved" } },
      {
        $group: {
          _id: null,
          productCount: { $sum: 1 },
          totalSales: { $sum: "$totalSales" },
          // only products that actually have reviews count toward the average
          averageRating: { $avg: { $cond: [{ $gt: ["$reviewCount", 0] }, "$averageRating", null] } },
        },
      },
    ]),
  ]);

  const stats = statsResult[0] ?? { productCount: 0, totalSales: 0, averageRating: null };

  return {
    profile,
    stats: {
      productCount: stats.productCount,
      totalSales: stats.totalSales,
      averageRating: stats.averageRating ? Math.round(stats.averageRating * 10) / 10 : 0,
    },
    products,
  };
};

export const SellerService = {
  apply,
  getMyApplication,
  listApplications,
  reviewApplication,
  getPublicProfile,
};