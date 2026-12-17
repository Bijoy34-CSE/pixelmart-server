import { Types } from "mongoose";
import { User, UserRole } from "./user.model";
import { Order } from "../order/order.model";
import { Product } from "../product/product.model";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";
import { escapeRegex } from "../../utils/escapeRegex";

// sellers with the most sales (then most products), counting approved products only
const getFeaturedSellers = () =>
  User.aggregate([
    { $match: { role: "seller", status: "active" } },
    {
      $lookup: {
        from: "products",
        let: { sellerId: "$_id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$seller", "$$sellerId"] }, status: "approved" } },
          { $group: { _id: null, count: { $sum: 1 }, sales: { $sum: "$totalSales" } } },
        ],
        as: "stats",
      },
    },
    { $unwind: "$stats" }, // drops sellers with no approved products
    {
      $project: {
        name: 1,
        image: 1,
        storeName: "$sellerApplication.storeName",
        productCount: "$stats.count",
        totalSales: "$stats.sales",
      },
    },
    { $sort: { totalSales: -1, productCount: -1 } },
    { $limit: 4 },
  ]);

type UserFilters = { search?: string; role?: string; status?: string };

const listUsers = async (filters: UserFilters, page: number, limit: number) => {
  const filter: Record<string, unknown> = {};
  if (filters.role) filter.role = filters.role;
  if (filters.status) filter.status = filters.status;
  if (filters.search) {
    const pattern = new RegExp(escapeRegex(filters.search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select("name email image role status createdAt sellerApplication.status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const getUserDetails = async (userId: string) => {
  if (!Types.ObjectId.isValid(userId)) throw new AppError(400, "Invalid user id");
  const user = await User.findById(userId).select("name email image role status phone bio createdAt sellerApplication").lean();
  if (!user) throw new AppError(404, "User not found");

  const id = new Types.ObjectId(userId);
  const [purchases, products] = await Promise.all([
    Order.aggregate([
      { $match: { buyer: id, paymentStatus: "paid" } },
      { $group: { _id: null, orders: { $sum: 1 }, spent: { $sum: "$total" } } },
    ]),
    Product.countDocuments({ seller: id }),
  ]);

  return {
    ...user,
    stats: {
      paidOrders: purchases[0]?.orders ?? 0,
      totalSpent: Math.round((purchases[0]?.spent ?? 0) * 100) / 100,
      products,
    },
  };
};

// stops the last active admin from being demoted or blocked, which would lock everyone out
const assertAnotherActiveAdmin = async (targetId: string) => {
  const others = await User.countDocuments({ role: "admin", status: "active", _id: { $ne: targetId } });
  if (others === 0) throw new AppError(400, "This is the only active admin. Promote someone else first.");
};

const changeRole = async (adminId: string, targetId: string, role: UserRole) => {
  if (!Types.ObjectId.isValid(targetId)) throw new AppError(400, "Invalid user id");
  if (adminId === targetId) throw new AppError(400, "You can't change your own role");

  const target = await User.findById(targetId).select("role status");
  if (!target) throw new AppError(404, "User not found");
  if (target.role === role) return target;

  if (target.role === "admin") await assertAnotherActiveAdmin(targetId);

  target.role = role;
  await target.save();
  return target;
};

const changeStatus = async (adminId: string, targetId: string, status: "active" | "blocked") => {
  if (!Types.ObjectId.isValid(targetId)) throw new AppError(400, "Invalid user id");
  if (adminId === targetId) throw new AppError(400, "You can't block your own account");

  const target = await User.findById(targetId).select("role status");
  if (!target) throw new AppError(404, "User not found");

  if (status === "blocked" && target.role === "admin") await assertAnotherActiveAdmin(targetId);

  target.status = status;
  await target.save();

  if (status === "blocked") {
    // end every open session so the block takes effect immediately, not when the cookie expires
    await User.db.collection("session").deleteMany({
      userId: { $in: [new Types.ObjectId(targetId), targetId] },
    });
  }
  return target;
};

export const UserService = { getFeaturedSellers, listUsers, getUserDetails, changeRole, changeStatus };