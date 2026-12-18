import { Schema, model, InferSchemaType } from "mongoose";

export const USER_ROLES = ["admin", "seller", "buyer"] as const;
export const USER_STATUSES = ["active", "blocked"] as const;
export const APPLICATION_STATUSES = ["pending", "approved", "rejected"] as const;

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

export type UserDoc = InferSchemaType<typeof userSchema>;
export type UserRole = (typeof USER_ROLES)[number];

export const User = model("User", userSchema);