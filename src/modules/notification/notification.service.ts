import { Types } from "mongoose";
import { Order } from "../order/order.model";
import { User } from "../user/user.model";

const LIMIT = 20;

// updates sellers posted after this buyer bought each product, newest first
const getMine = async (buyerId: string) => {
  const buyer = new Types.ObjectId(buyerId);
  const user = await User.findById(buyerId).select("notificationsReadAt").lean<{ notificationsReadAt?: Date }>();
  const readAt = user?.notificationsReadAt ?? new Date(0);

  const [result] = await Order.aggregate([
    { $match: { buyer, paymentStatus: "paid" } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        purchasedAt: { $min: "$paidAt" },
        lastDownloadedAt: { $max: "$items.lastDownloadedAt" },
      },
    },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1, slug: 1, thumbnail: 1, updates: 1 } }],
        as: "product",
      },
    },
    { $unwind: "$product" },
    { $unwind: "$product.updates" },
    { $match: { $expr: { $gt: ["$product.updates.createdAt", "$purchasedAt"] } } },
    {
      $project: {
        _id: 0,
        productId: "$_id",
        name: "$product.name",
        slug: "$product.slug",
        thumbnail: "$product.thumbnail",
        note: "$product.updates.note",
        createdAt: "$product.updates.createdAt",
        // seen once they downloaded after it, or marked everything read after it
        unread: {
          $gt: ["$product.updates.createdAt", { $max: [{ $ifNull: ["$lastDownloadedAt", new Date(0)] }, readAt] }],
        },
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        items: [{ $limit: LIMIT }],
        unread: [{ $match: { unread: true } }, { $count: "count" }],
      },
    },
  ]);

  return { items: result?.items ?? [], unreadCount: result?.unread[0]?.count ?? 0 };
};

const markAllRead = async (buyerId: string) => {
  await User.updateOne({ _id: buyerId }, { $set: { notificationsReadAt: new Date() } });
  return { unreadCount: 0 };
};

export const NotificationService = { getMine, markAllRead };