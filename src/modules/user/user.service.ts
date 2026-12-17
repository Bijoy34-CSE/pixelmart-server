import { User } from "./user.model";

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

export const UserService = { getFeaturedSellers };