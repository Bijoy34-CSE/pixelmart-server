import { Schema, model, InferSchemaType } from "mongoose";

export const USER_ROLES = ["admin", "seller", "buyer"] as const;
export const USER_STATUSES = ["active", "blocked"] as const;
export const APPLICATION_STATUSES = ["pending", "approved", "rejected"] as const;
export const COUPON_TYPES = ["percent", "fixed"] as const;
export const VERIFICATION_STATUSES = ["pending", "verified", "rejected"] as const;

// seller applications live on the user, so the six-collection design stays intact
const sellerApplicationSchema = new Schema(
  {
    storeName: String,
    storeDescription: String,
    portfolioUrl: String,
    specialties: [String],
    status: { type: String, enum: APPLICATION_STATUSES },
    rejectionReason: String,
    submittedAt: Date,
    reviewedAt: Date,
  },
  { _id: false }
);

// a seller's discount codes; the discount always comes out of that seller's own items
const couponSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    type: { type: String, enum: COUPON_TYPES, required: true },
    value: { type: Number, required: true },
    minSubtotal: { type: Number, default: 0 },
    maxUses: Number,
    usedCount: { type: Number, default: 0 },
    expiresAt: Date,
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// the verified badge: an established seller asks, an admin checks their work and decides
const sellerVerificationSchema = new Schema(
  {
    status: { type: String, enum: VERIFICATION_STATUSES },
    portfolioUrl: String,
    note: String,
    rejectionReason: String,
    submittedAt: Date,
    reviewedAt: Date,
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    image: String,
    role: { type: String, enum: USER_ROLES, default: "buyer" },
    status: { type: String, enum: USER_STATUSES, default: "active" },
    phone: String,
    bio: String,
    // embedded for the same reason; product ids, newest saved item last
    wishlist: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
    sellerApplication: sellerApplicationSchema,
    sellerVerification: sellerVerificationSchema,
    coupons: { type: [couponSchema], default: undefined },
    // product updates a buyer's items shipped before this moment count as read
    notificationsReadAt: Date,
    createdAt: Date,
    updatedAt: Date,
  },
  {
    // better auth owns this collection, so we reuse its name and don't let mongoose add its own timestamps
    collection: "user",
    timestamps: false,
    strict: false,
  }
);

userSchema.index({ role: 1 });
userSchema.index({ status: 1 });
userSchema.index({ "sellerApplication.status": 1, "sellerApplication.submittedAt": -1 });
userSchema.index({ "sellerVerification.status": 1, "sellerVerification.submittedAt": -1 });
// checkout looks a code up across every seller, so this keeps it a single index hit
userSchema.index({ "coupons.code": 1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type UserRole = (typeof USER_ROLES)[number];
export type CouponType = (typeof COUPON_TYPES)[number];

export const User = model("User", userSchema);