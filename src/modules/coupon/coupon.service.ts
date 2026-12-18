import { User } from "../user/user.model";
import AppError from "../../utils/AppError";
import { CreateCouponPayload } from "./coupon.validation";

const MAX_COUPONS = 20;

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

export const CouponService = { listMine, create, setActive, remove };