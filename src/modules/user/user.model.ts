import { Schema, model, InferSchemaType } from "mongoose";

export const USER_ROLES = ["admin", "seller", "buyer"] as const;
export const USER_STATUSES = ["active", "blocked"] as const;

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    image: String,
    role: { type: String, enum: USER_ROLES, default: "buyer" },
    status: { type: String, enum: USER_STATUSES, default: "active" },
    phone: String,
    bio: String,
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

export type UserDoc = InferSchemaType<typeof userSchema>;
export type UserRole = (typeof USER_ROLES)[number];

export const User = model("User", userSchema);