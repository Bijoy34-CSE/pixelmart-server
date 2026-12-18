import { Types } from "mongoose";
import { User } from "../user/user.model";
import { Order } from "../order/order.model";
import AppError from "../../utils/AppError";
import { CreateCouponPayload } from "./coupon.validation";

const MAX_COUPONS = 20;
const MIN_ITEM_PRICE = 0.5; // stripe won't charge less than 50 cents

const round = (value: number) => Math.round(value * 100) / 100;

type StoredCoupon = {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minSubtotal?: number;
  maxUses?: number | null;
  usedCount?: number;
  expiresAt?: Date | null;
  active?: boolean;
  createdAt?: Date;
};

const readCoupons = async (sellerId: string) => {
  const seller = await User.findById(sellerId).select("coupons").lean<{ coupons?: StoredCoupon[] }>();
  return (seller?.coupons ?? []).sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
};

const listMine = (sellerId: string) => readCoupons(sellerId);

const create = async (sellerId: string, payload: CreateCouponPayload) => {
  // codes are global, so a buyer typing one always lands on exactly one seller
  const taken = await User.exists({ "coupons.code": payload.code });
  if (taken) throw new AppError(409, `The code ${payload.code} is already taken. Try another one.`);

  const coupon = {
    code: payload.code,
    type: payload.type,
    value: payload.value,
    minSubtotal: payload.minSubtotal ?? 0,
    maxUses: payload.maxUses ?? undefined,
    expiresAt: payload.expiresAt ?? undefined,
    usedCount: 0,
    active: true,
    createdAt: new Date(),
  };

  const result = await User.updateOne(
    { _id: sellerId, [`coupons.${MAX_COUPONS - 1}`]: { $exists: false } },
    { $push: { coupons: coupon } }
  );
  if (result.matchedCount === 0) {
    throw new AppError(400, `You can have up to ${MAX_COUPONS} coupons. Delete an old one first.`);
  }
  return coupon;
};

const setActive = async (sellerId: string, code: string, active: boolean) => {
  const result = await User.updateOne(
    { _id: sellerId, "coupons.code": code.toUpperCase() },
    { $set: { "coupons.$.active": active } }
  );
  if (result.matchedCount === 0) throw new AppError(404, "Coupon not found");
  return { code: code.toUpperCase(), active };
};

const remove = async (sellerId: string, code: string) => {
  const upper = code.toUpperCase();
  const coupon = (await readCoupons(sellerId)).find((c) => c.code === upper);
  if (!coupon) throw new AppError(404, "Coupon not found");

  // a used code stays on record so past orders still make sense; it just stops working
  if ((coupon.usedCount ?? 0) > 0) {
    await setActive(sellerId, upper, false);
    return { deactivated: true };
  }

  await User.updateOne({ _id: sellerId }, { $pull: { coupons: { code: upper } } });
  return { deleted: true };
};

type PricedItem = { seller: Types.ObjectId | string; price: number; couponDiscount?: number };

// checks every rule on the server and spreads the discount over that seller's items
const applyCoupon = async <T extends PricedItem>(code: string, buyerId: string, items: T[]) => {
  const upper = code.trim().toUpperCase();

  const owner = await User.findOne({ "coupons.code": upper, role: "seller", status: "active" })
    .select("name sellerApplication.storeName coupons")
    .lean<{ _id: Types.ObjectId; name: string; sellerApplication?: { storeName?: string }; coupons?: StoredCoupon[] }>();
  const coupon = owner?.coupons?.find((c) => c.code === upper);

  if (!owner || !coupon) throw new AppError(404, "That code isn't valid");
  if (coupon.active === false) throw new AppError(400, "This code is no longer active");
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
    throw new AppError(400, "This code has expired");
  }
  if (coupon.maxUses && (coupon.usedCount ?? 0) >= coupon.maxUses) {
    throw new AppError(400, "This code has reached its usage limit");
  }

  const sellerId = owner._id.toString();
  const storeName = owner.sellerApplication?.storeName || owner.name;
  const eligible = items.filter((item) => item.seller.toString() === sellerId);
  if (eligible.length === 0) throw new AppError(400, `This code only works on products from ${storeName}`);

  const eligibleTotal = round(eligible.reduce((sum, item) => sum + item.price, 0));
  if (eligibleTotal < (coupon.minSubtotal ?? 0)) {
    throw new AppError(400, `Spend at least $${coupon.minSubtotal} on ${storeName}'s products to use this code`);
  }

  const alreadyUsed = await Order.exists({ buyer: buyerId, paymentStatus: "paid", "coupon.code": upper });
  if (alreadyUsed) throw new AppError(409, "You've already used this code");

  const raw = coupon.type === "percent" ? (eligibleTotal * coupon.value) / 100 : coupon.value;
  const ceiling = eligibleTotal - MIN_ITEM_PRICE * eligible.length;
  const amount = round(Math.max(0, Math.min(raw, ceiling)));
  if (amount <= 0) throw new AppError(400, "These items are already at their lowest price");

  // split in cents, proportional to each item's price; the last item takes the rounding remainder
  const totalCents = Math.round(amount * 100);
  let remaining = totalCents;
  const shares = new Map<T, number>();
  eligible.forEach((item, index) => {
    const share =
      index === eligible.length - 1 ? remaining : Math.floor((totalCents * item.price) / eligibleTotal);
    shares.set(item, share);
    remaining -= share;
  });

  const discounted = items.map((item) => {
    const share = shares.get(item);
    if (!share) return item;
    return { ...item, price: round(item.price - share / 100), couponDiscount: round(share / 100) };
  });

  return {
    items: discounted,
    coupon: { code: upper, seller: owner._id, storeName, type: coupon.type, value: coupon.value, amount },
  };
};

export const CouponService = { listMine, create, setActive, remove, applyCoupon };