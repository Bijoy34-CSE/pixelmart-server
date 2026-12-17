import { Schema, model } from "mongoose";
import { slugify } from "../../utils/slugify";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    icon: { type: String, default: "shapes" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.pre("validate", function () {
  if (this.isModified("name")) this.slug = slugify(this.name);
});

export const Category = model("Category", categorySchema);