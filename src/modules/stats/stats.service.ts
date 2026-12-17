import { Types } from "mongoose";
import { Order } from "../order/order.model";

const round = (value: number) => Math.round(value * 100) / 100;

const getBuyerStats = async (buyerId: string) => {
  const buyer = new Types.ObjectId(buyerId);

  // one pass over the buyer's paid orders, split into the numbers the overview needs
  const [summary] = await Order.aggregate([
    { $match: { buyer, paymentStatus: "paid" } },
    {
      $facet: {
        totals: [
          { $group: { _id: null, totalPurchases: { $sum: 1 }, totalSpent: { $sum: "$total" } } },
        ],
        products: [{ $unwind: "$items" }, { $group: { _id: "$items.product" } }, { $count: "count" }],
        recentDownloads: [
          { $unwind: "$items" },
          { $match: { "items.lastDownloadedAt": { $exists: true } } },
          { $sort: { "items.lastDownloadedAt": -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              product: "$items.product",
              name: "$items.name",
              thumbnail: "$items.thumbnail",
              lastDownloadedAt: "$items.lastDownloadedAt",
            },
          },
        ],
      },
    },
  ]);

  const [recentPurchases, totalReviews] = await Promise.all([
    Order.find({ buyer, paymentStatus: "paid" })
      .sort({ paidAt: -1 })
      .limit(5)
      .select("orderNumber items.name total paidAt")
      .lean(),
    Order.db.collection("reviews").countDocuments({ buyer }),
  ]);

  return {
    totalPurchases: summary.totals[0]?.totalPurchases ?? 0,
    totalSpent: round(summary.totals[0]?.totalSpent ?? 0),
    downloadableProducts: summary.products[0]?.count ?? 0,
    totalReviews,
    recentPurchases,
    recentDownloads: summary.recentDownloads,
  };
};

export const StatsService = { getBuyerStats };