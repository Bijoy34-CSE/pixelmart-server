import { Types } from "mongoose";
import { Order } from "./order.model";
import { Product } from "../product/product.model";
import { Payment } from "../payment/payment.model";
import { User } from "../user/user.model";
import { CouponService } from "../coupon/coupon.service";
import { stripe } from "../../config/stripe";
import { storage } from "../../config/storage";
import { config } from "../../config";
import AppError from "../../utils/AppError";
import { buildMeta } from "../../utils/pagination";
import { escapeRegex } from "../../utils/escapeRegex";

const round = (value: number) => Math.round(value * 100) / 100;

const generateOrderNumber = () =>
  `PM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

// prices always come from the database here, never from the client's cart
const buildOrderItems = async (buyerId: string, productIds: string[], couponCode?: string) => {
  const ids = [...new Set(productIds)];

  const products = await Product.find({ _id: { $in: ids }, status: "approved" })
    .select("name thumbnail price finalPrice seller")
    .lean();

  if (products.length !== ids.length) {
    throw new AppError(400, "Some items are no longer available. Remove them from your cart and try again.");
  }

  const ownProduct = products.find((p) => p.seller.toString() === buyerId);
  if (ownProduct) throw new AppError(400, `You can't buy your own product "${ownProduct.name}"`);

  const alreadyOwned = await Order.findOne({
    buyer: buyerId,
    paymentStatus: "paid",
    "items.product": { $in: ids },
  })
    .select("items.product items.name")
    .lean();

  if (alreadyOwned) {
    const owned = alreadyOwned.items.find((item) => ids.includes(item.product.toString()));
    throw new AppError(409, `You already own "${owned?.name}". Find it in your downloads.`);
  }

  let items = products.map((p) => ({
    product: p._id,
    seller: p.seller,
    name: p.name,
    thumbnail: p.thumbnail,
    unitPrice: p.price,
    price: p.finalPrice,
    couponDiscount: 0,
  }));

  const subtotal = round(items.reduce((sum, item) => sum + item.unitPrice, 0));
  const afterProductDiscounts = round(items.reduce((sum, item) => sum + item.price, 0));

  let coupon: Awaited<ReturnType<typeof CouponService.applyCoupon>>["coupon"] | undefined;
  if (couponCode) {
    const applied = await CouponService.applyCoupon(couponCode, buyerId, items);
    items = applied.items;
    coupon = applied.coupon;
  }

  const total = round(items.reduce((sum, item) => sum + item.price, 0));

  return {
    items,
    subtotal,
    productDiscount: round(subtotal - afterProductDiscounts),
    couponDiscount: coupon?.amount ?? 0,
    discount: round(subtotal - total),
    total,
    coupon,
  };
};

const previewOrder = (buyerId: string, productIds: string[], couponCode?: string) =>
  buildOrderItems(buyerId, productIds, couponCode);

const createCheckoutSession = async (
  buyer: { id: string; email: string },
  productIds: string[],
  couponCode?: string
) => {
  const { productDiscount: _p, couponDiscount: _c, ...summary } = await buildOrderItems(
    buyer.id,
    productIds,
    couponCode
  );

  const order = await Order.create({
    orderNumber: generateOrderNumber(),
    buyer: buyer.id,
    ...summary,
  });

  const clientUrl = config.clientUrls[0];

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: buyer.email,
    client_reference_id: order._id.toString(),
    metadata: { orderId: order._id.toString(), ...(summary.coupon && { coupon: summary.coupon.code }) },
    line_items: summary.items.map((item) => ({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: Math.round(item.price * 100),
        product_data: {
          name: item.name,
          ...(item.couponDiscount > 0 &&
            summary.coupon && { description: `Includes ${summary.coupon.code} discount` }),
          // stripe can only show images it can reach, so skip relative seed paths
          images: item.thumbnail?.startsWith("https://") ? [item.thumbnail] : undefined,
        },
      },
    })),
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payment/cancelled?order=${order._id}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60, // 30 minutes, the minimum stripe allows
  });

  order.stripeSessionId = session.id;
  await order.save();

  return { url: session.url, orderId: order._id };
};

const cancelOrder = async (buyerId: string, orderId: string) => {
  if (!Types.ObjectId.isValid(orderId)) throw new AppError(400, "Invalid order id");

  const order = await Order.findOneAndUpdate(
    { _id: orderId, buyer: buyerId, paymentStatus: "unpaid", orderStatus: "pending" },
    { orderStatus: "cancelled" },
    { returnDocument: "after" }
  );

  if (!order) {
    // already paid, already cancelled, or not this buyer's order; nothing to do
    return Order.findOne({ _id: orderId, buyer: buyerId }).lean();
  }

  if (order.stripeSessionId) {
    await stripe.checkout.sessions.expire(order.stripeSessionId).catch(() => null);
  }
  return order;
};

const getMyOrders = async (buyerId: string, page: number, limit: number) => {
  const filter = { buyer: buyerId };

  const [items, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("orderNumber items total paymentStatus orderStatus createdAt paidAt coupon.code")
      .lean(),
    Order.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const getMyOrderById = async (buyerId: string, orderId: string) => {
  if (!Types.ObjectId.isValid(orderId)) throw new AppError(400, "Invalid order id");

  // buyer is part of the query, so nobody can open someone else's order by guessing ids
  const order = await Order.findOne({ _id: orderId, buyer: buyerId }).lean();
  if (!order) throw new AppError(404, "Order not found");

  const payment = await Payment.findOne({ order: order._id })
    .select("transactionId gateway amount currency status validatedAt gatewayDetails.paymentMethod gatewayDetails.cardBrand")
    .lean();

  return { ...order, payment };
};

// everything the buyer owns, one row per product, with a flag when the seller shipped an update
const getMyLibrary = async (buyerId: string) =>
  Order.aggregate([
    { $match: { buyer: new Types.ObjectId(buyerId), paymentStatus: "paid" } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        purchasedAt: { $min: "$paidAt" },
        lastDownloadedAt: { $max: "$items.lastDownloadedAt" },
        name: { $first: "$items.name" },
        thumbnail: { $first: "$items.thumbnail" },
      },
    },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        pipeline: [{ $project: { slug: 1, fileType: 1, fileSize: 1, updates: 1 } }],
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        // updates the seller posted after this buyer paid
        newUpdates: {
          $filter: {
            input: { $ifNull: ["$product.updates", []] },
            as: "update",
            cond: { $gt: ["$$update.createdAt", "$purchasedAt"] },
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        productId: "$_id",
        name: 1,
        thumbnail: 1,
        purchasedAt: 1,
        lastDownloadedAt: 1,
        slug: "$product.slug",
        fileType: "$product.fileType",
        fileSize: "$product.fileSize",
        latestUpdate: { $last: "$newUpdates" },
        updateCount: { $size: "$newUpdates" },
      },
    },
    { $sort: { purchasedAt: -1 } },
  ]);

const getDownloadLink = async (buyerId: string, productId: string) => {
  if (!Types.ObjectId.isValid(productId)) throw new AppError(400, "Invalid product id");
  const productObjectId = new Types.ObjectId(productId);

  const order = await Order.findOne({
    buyer: buyerId,
    paymentStatus: "paid",
    "items.product": productObjectId,
  }).select("_id");
  if (!order) throw new AppError(403, "You need to buy this product before downloading it");

  const product = await Product.findById(productId).select("+file name");
  if (!product?.file?.key) throw new AppError(404, "The file for this product is missing");

  // a short-lived link; sharing it is useless a minute later
  const { data, error } = await storage.createSignedUrl(product.file.key, 60, {
    download: product.file.originalName || `${product.name}.zip`,
  });
  if (error || !data) throw new AppError(502, "Couldn't prepare the download, please try again");

  await Order.updateOne(
    { _id: order._id },
    { $set: { "items.$[item].lastDownloadedAt": new Date() } },
    { arrayFilters: [{ "item.product": productObjectId }] }
  );

  return { url: data.signedUrl };
};

// admin: search by order number or buyer email, filter by order status
const listAllOrders = async (filters: { search?: string; status?: string }, page: number, limit: number) => {
  const filter: Record<string, unknown> = {};
  if (filters.status) filter.orderStatus = filters.status;

  if (filters.search) {
    const pattern = new RegExp(escapeRegex(filters.search), "i");
    const buyers = await User.find({ email: pattern }).select("_id").lean();
    filter.$or = [{ orderNumber: pattern }, { buyer: { $in: buyers.map((b) => b._id) } }];
  }

  const [items, total] = await Promise.all([
    Order.find(filter)
      .select("orderNumber buyer items.name items.price total orderStatus paymentStatus createdAt paidAt coupon.code")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("buyer", "name email")
      .lean(),
    Order.countDocuments(filter),
  ]);

  return { items, meta: buildMeta(page, limit, total) };
};

const getOrderForAdmin = async (orderId: string) => {
  if (!Types.ObjectId.isValid(orderId)) throw new AppError(400, "Invalid order id");
  const order = await Order.findById(orderId).populate("buyer", "name email").lean();
  if (!order) throw new AppError(404, "Order not found");

  const payment = await Payment.findOne({ order: order._id })
    .select("transactionId gateway amount currency status validatedAt gatewayDetails")
    .lean();
  return { ...order, payment };
};

export const OrderService = {
  previewOrder,
  createCheckoutSession,
  cancelOrder,
  getMyOrders,
  getMyOrderById,
  getMyLibrary,
  getDownloadLink,
  listAllOrders,
  getOrderForAdmin,
};