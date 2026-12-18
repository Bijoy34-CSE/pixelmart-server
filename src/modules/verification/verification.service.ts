import { Types } from "mongoose";
import { User } from "../user/user.model";
import { Product } from "../product/product.model";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";
import { RequestVerificationPayload } from "./verification.validation";

const MIN_APPROVED_PRODUCTS = 1;

type Verification = {
  status?: "pending" | "verified" | "rejected";
  portfolioUrl?: string;
  note?: string;
  rejectionReason?: string;
  submittedAt?: Date;
  reviewedAt?: Date;
};

const countApproved = (sellerId: string | Types.ObjectId) =>
  Product.countDocuments({ seller: sellerId, status: "approved" });

const getMine = async (sellerId: string) => {
  const [user, approvedProducts] = await Promise.all([
    User.findById(sellerId).select("sellerVerification").lean<{ sellerVerification?: Verification }>(),
    countApproved(sellerId),
  ]);

  return {
    verification: user?.sellerVerification ?? null,
    approvedProducts,
    requiredProducts: MIN_APPROVED_PRODUCTS,
    eligible: approvedProducts >= MIN_APPROVED_PRODUCTS,
  };
};

const request = async (sellerId: string, payload: RequestVerificationPayload) => {
  const user = await User.findById(sellerId).select("sellerVerification").lean<{ sellerVerification?: Verification }>();
  const current = user?.sellerVerification?.status;

  if (current === "verified") throw new AppError(409, "Your store is already verified");
  if (current === "pending") throw new AppError(409, "Your request is already being reviewed");

  // only sellers with something live can be vouched for
  const approved = await countApproved(sellerId);
  if (approved < MIN_APPROVED_PRODUCTS) {
    throw new AppError(400, "Get at least one product approved before asking for verification");
  }

  const verification = { ...payload, status: "pending", submittedAt: new Date() };
  await User.updateOne({ _id: sellerId, role: "seller" }, { $set: { sellerVerification: verification } });
  return verification;
};

const list = async (status: string | undefined, page: number, limit: number) => {
  const filter: Record<string, unknown> = { role: "seller", "sellerVerification.status": { $exists: true } };
  if (status) filter["sellerVerification.status"] = status;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email image createdAt sellerVerification sellerApplication.storeName")
      .sort({ "sellerVerification.submittedAt": -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  // give the admin something concrete to judge: what's live and how it sells
  const stats = await Product.aggregate([
    { $match: { seller: { $in: users.map((u) => u._id) }, status: "approved" } },
    {
      $group: {
        _id: "$seller",
        approvedProducts: { $sum: 1 },
        totalSales: { $sum: "$totalSales" },
        reviews: { $sum: "$reviewCount" },
      },
    },
  ]);

  const items = users.map((u) => {
    const row = stats.find((s) => s._id.toString() === u._id.toString());
    return {
      ...u,
      approvedProducts: row?.approvedProducts ?? 0,
      totalSales: row?.totalSales ?? 0,
      reviews: row?.reviews ?? 0,
    };
  });

  return { items, meta: buildMeta(page, limit, total) };
};

const review = async (userId: string, action: "approve" | "reject" | "revoke", reason?: string) => {
  if (!Types.ObjectId.isValid(userId)) throw new AppError(400, "Invalid user id");

  const now = new Date();
  // each action only applies from the right starting state, so double clicks can't flip it twice
  const rules = {
    approve: {
      from: "pending",
      update: { $set: { "sellerVerification.status": "verified", "sellerVerification.reviewedAt": now }, $unset: { "sellerVerification.rejectionReason": "" } },
    },
    reject: {
      from: "pending",
      update: { $set: { "sellerVerification.status": "rejected", "sellerVerification.rejectionReason": reason, "sellerVerification.reviewedAt": now } },
    },
    revoke: {
      from: "verified",
      update: { $set: { "sellerVerification.status": "rejected", "sellerVerification.rejectionReason": reason, "sellerVerification.reviewedAt": now } },
    },
  } as const;

  const rule = rules[action];
  const user = await User.findOneAndUpdate(
    { _id: userId, role: "seller", "sellerVerification.status": rule.from },
    rule.update,
    { returnDocument: "after" }
  )
    .select("name sellerVerification")
    .lean();

  if (!user) {
    throw new AppError(409, action === "revoke" ? "This seller isn't verified right now" : "This request isn't waiting for a decision anymore");
  }
  return user;
};

export const VerificationService = { getMine, request, list, review };