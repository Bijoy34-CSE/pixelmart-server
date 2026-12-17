import { Schema, model, Types } from "mongoose";
import { FILE_TYPES, PRODUCT_STATUSES } from "./product.constants";
import { slugify } from "../../utils/slugify";

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    seller: { type: Schema.Types.ObjectId, ref: "User", required: true },

    shortDescription: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    thumbnail: { type: String, required: true },
    previewImages: { type: [String], default: [] },

    // the private file; never sent to public routes
    file: {
      type: {
        key: { type: String, required: true },
        originalName: String,
        mimeType: String,
      },
      select: false,
    },
    fileType: { type: String, enum: FILE_TYPES, required: true },
    fileSize: { type: Number, required: true }, // bytes

    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 },
    // what the buyer actually pays; used for price filters and sorting
    finalPrice: { type: Number, required: true, min: 0 },

    tags: { type: [String], default: [] },

    status: { type: String, enum: PRODUCT_STATUSES, default: "pending" },
    rejectionReason: String,
    approvedAt: Date,

    totalSales: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },

    // seller changelog, shown to buyers who already own the product
    updates: {
      type: [{ note: String, createdAt: { type: Date, default: Date.now } }],
      default: [],
    },
  },
  { timestamps: true }
);

productSchema.pre("validate", function () {
  const hasDiscount = this.discountPrice != null && this.discountPrice < this.price;
  this.finalPrice = hasDiscount ? this.discountPrice! : this.price;

  if (this.isNew && !this.slug) {
    // short id suffix keeps slugs unique even when two sellers pick the same name
    this.slug = `${slugify(this.name)}-${new Types.ObjectId().toString().slice(-5)}`;
  }

  this.tags = [...new Set(this.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
});

// every public query starts with status: "approved", so it leads these indexes
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ status: 1, finalPrice: 1 });
productSchema.index({ status: 1, totalSales: -1 });
productSchema.index({ status: 1, category: 1 });
productSchema.index({ status: 1, averageRating: -1 });
productSchema.index({ seller: 1, status: 1 });

export const Product = model("Product", productSchema);