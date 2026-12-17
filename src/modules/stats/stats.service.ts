import { Types } from "mongoose";
import { Order } from "../order/order.model";
import { Product } from "../product/product.model";
import { User } from "../user/user.model";
import { buildMeta } from "../../utils/pagination";

const COMMISSION_RATE = 0.1; // platform keeps 10%, seller gets 90%

const round = (value: number) => Math.round(value * 100) / 100;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type MonthRow = { _id: { y: number; m: number }; sales: number; gross: number };

// the aggregation only returns months that had activity; the charts need every month, zeros included
const fillMonths = (rows: MonthRow[], count = 6) => {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    const row = rows.find((r) => r._id.y === date.getFullYear() && r._id.m === date.getMonth() + 1);
    const gross = round(row?.gross ?? 0);
    return {
      month: `${MONTH_NAMES[date.getMonth()]} ${String(date.getFullYear()).slice(2)}`,
      sales: row?.sales ?? 0,
      gross,
      earnings: round(gross * (1 - COMMISSION_RATE)),
    };
  });
};

const sixMonthsBack = () => {
  const date = new Date();
  date.setMonth(date.getMonth() - 5, 1);
  date.setHours(0, 0, 0, 0);
  return date;
};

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

// every paid order item that belongs to this seller (orders can mix several sellers)
const sellerItemsPipeline = (seller: Types.ObjectId) => [
  { $match: { paymentStatus: "paid", "items.seller": seller } },
  { $unwind: "$items" },
  { $match: { "items.seller": seller } },
];

const getSellerStats = async (sellerId: string) => {
  const seller = new Types.ObjectId(sellerId);
  const since = sixMonthsBack();

  const [statusCounts, ratingResult, salesResult] = await Promise.all([
    Product.aggregate([{ $match: { seller } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Product.aggregate([
      { $match: { seller, reviewCount: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          weighted: { $sum: { $multiply: ["$averageRating", "$reviewCount"] } },
          reviews: { $sum: "$reviewCount" },
        },
      },
    ]),
    Order.aggregate([
      ...sellerItemsPipeline(seller),
      {
        $facet: {
          totals: [{ $group: { _id: null, unitsSold: { $sum: 1 }, gross: { $sum: "$items.price" } } }],
          monthly: [
            { $match: { paidAt: { $gte: since } } },
            {
              $group: {
                _id: { y: { $year: "$paidAt" }, m: { $month: "$paidAt" } },
                sales: { $sum: 1 },
                gross: { $sum: "$items.price" },
              },
            },
          ],
          bestSellers: [
            {
              $group: {
                _id: "$items.product",
                name: { $first: "$items.name" },
                thumbnail: { $first: "$items.thumbnail" },
                sales: { $sum: 1 },
                revenue: { $sum: "$items.price" },
              },
            },
            { $sort: { sales: -1, revenue: -1 } },
            { $limit: 5 },
          ],
        },
      },
    ]),
  ]);

  const counts = Object.fromEntries(statusCounts.map((row) => [row._id, row.count])) as Record<string, number>;
  const rating = ratingResult[0];
  const sales = salesResult[0];
  const gross = round(sales.totals[0]?.gross ?? 0);

  return {
    products: {
      total: Object.values(counts).reduce((sum, n) => sum + n, 0),
      approved: counts.approved ?? 0,
      pending: counts.pending ?? 0,
      rejected: counts.rejected ?? 0,
      archived: counts.archived ?? 0,
    },
    totalSales: sales.totals[0]?.unitsSold ?? 0,
    grossSales: gross,
    estimatedEarnings: round(gross * (1 - COMMISSION_RATE)),
    averageRating: rating ? round(rating.weighted / rating.reviews) : 0,
    monthly: fillMonths(sales.monthly),
    bestSellers: sales.bestSellers.map((item: { revenue: number }) => ({ ...item, revenue: round(item.revenue) })),
  };
};

const getSellerSales = async (sellerId: string, page: number, limit: number) => {
  const seller = new Types.ObjectId(sellerId);

  const [result] = await Order.aggregate([
    ...sellerItemsPipeline(seller),
    { $sort: { paidAt: -1 } },
    {
      $facet: {
        rows: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              orderId: "$_id",
              orderNumber: 1,
              productId: "$items.product",
              product: "$items.name",
              thumbnail: "$items.thumbnail",
              purchaseDate: "$paidAt",
              quantity: { $literal: 1 }, // digital goods are always one copy
              gross: "$items.price",
              commission: { $round: [{ $multiply: ["$items.price", COMMISSION_RATE] }, 2] },
              net: { $round: [{ $multiply: ["$items.price", 1 - COMMISSION_RATE] }, 2] },
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);

  return { items: result.rows, meta: buildMeta(page, limit, result.total[0]?.count ?? 0) };
};

const getSellerEarnings = async (sellerId: string) => {
  const seller = new Types.ObjectId(sellerId);

  const [result] = await Order.aggregate([
    ...sellerItemsPipeline(seller),
    {
      $facet: {
        totals: [{ $group: { _id: null, gross: { $sum: "$items.price" }, sales: { $sum: 1 } } }],
        history: [
          {
            $group: {
              _id: { y: { $year: "$paidAt" }, m: { $month: "$paidAt" } },
              sales: { $sum: 1 },
              gross: { $sum: "$items.price" },
            },
          },
          { $sort: { "_id.y": -1, "_id.m": -1 } },
        ],
      },
    },
  ]);

  const gross = round(result.totals[0]?.gross ?? 0);

  return {
    grossSales: gross,
    commission: round(gross * COMMISSION_RATE),
    netEarnings: round(gross * (1 - COMMISSION_RATE)),
    totalSales: result.totals[0]?.sales ?? 0,
    history: result.history.map((row: MonthRow) => ({
      month: `${MONTH_NAMES[row._id.m - 1]} ${row._id.y}`,
      sales: row.sales,
      gross: round(row.gross),
      commission: round(row.gross * COMMISSION_RATE),
      net: round(row.gross * (1 - COMMISSION_RATE)),
    })),
  };
};

const getAdminStats = async () => {
  const since = sixMonthsBack();

  const [userCounts, productCounts, pendingSellers, orderTotals, monthlySales, registrations, categories] =
    await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Product.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      User.countDocuments({ "sellerApplication.status": "pending" }),
      Order.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            paid: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] } },
            // only stripe-verified orders count toward revenue
            revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$total", 0] } },
          },
        },
      ]),
      Order.aggregate([
        { $match: { paymentStatus: "paid", paidAt: { $gte: since } } },
        {
          $group: {
            _id: { y: { $year: "$paidAt" }, m: { $month: "$paidAt" } },
            sales: { $sum: 1 },
            gross: { $sum: "$total" },
          },
        },
      ]),
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
            sales: { $sum: 1 },
            gross: { $sum: 0 },
          },
        },
      ]),
      Product.aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "category" } },
        { $unwind: "$category" },
        { $project: { _id: 0, name: "$category.name", count: 1 } },
        { $sort: { count: -1 } },
      ]),
    ]);

  const users = Object.fromEntries(userCounts.map((row) => [row._id, row.count])) as Record<string, number>;
  const products = Object.fromEntries(productCounts.map((row) => [row._id, row.count])) as Record<string, number>;
  const revenue = round(orderTotals[0]?.revenue ?? 0);

  return {
    users: {
      total: Object.values(users).reduce((sum, n) => sum + n, 0),
      admins: users.admin ?? 0,
      sellers: users.seller ?? 0,
      buyers: users.buyer ?? 0,
    },
    products: {
      total: Object.values(products).reduce((sum, n) => sum + n, 0),
      approved: products.approved ?? 0,
      pending: products.pending ?? 0,
    },
    pendingApprovals: { products: products.pending ?? 0, sellers: pendingSellers },
    orders: { total: orderTotals[0]?.total ?? 0, paid: orderTotals[0]?.paid ?? 0 },
    grossRevenue: revenue,
    platformEarnings: round(revenue * COMMISSION_RATE),
    monthlySales: fillMonths(monthlySales).map(({ month, sales, gross }) => ({ month, orders: sales, revenue: gross })),
    registrations: fillMonths(registrations).map(({ month, sales }) => ({ month, users: sales })),
    categories,
  };
};

export const StatsService = {
  getBuyerStats,
  getSellerStats,
  getSellerSales,
  getSellerEarnings,
  getAdminStats,
};