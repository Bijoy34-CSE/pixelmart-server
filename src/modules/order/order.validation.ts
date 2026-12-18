import { z } from "zod";
import { couponCode } from "../coupon/coupon.validation";

export const checkoutSchema = z.object({
  productIds: z
    .array(z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id"))
    .min(1, "Your cart is empty")
    .max(20, "You can buy up to 20 products at once"),
  couponCode: couponCode.optional(),
});