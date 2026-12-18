import { Types } from "mongoose";
import { User } from "../user/user.model";
import { Product } from "../product/product.model";
import AppError from "../../utils/AppError";

const MAX_ITEMS = 100;
const CARD_FIELDS =
  "name slug thumbnail price discountPrice finalPrice fileType averageRating reviewCount totalSales category seller createdAt";

const readIds = async (userId: string) => {
  const user = await User.findById(userId).select("wishlist").lean<{ wishlist?: Types.ObjectId[] }>();
  return (user?.wishlist ?? []).map((id) => id.toString());
};

// the client only needs ids to colour the hearts, so this stays tiny
const getIds = (userId: string) => readIds(userId);

const getWishlist = async (userId: string) => {
  const ids = await readIds(userId);
  if (ids.length === 0) return [];

  // products that were archived or rejected since they were saved simply drop out
  const products = await Product.find({ _id: { $in: ids }, status: "approved" })
    .select(CARD_FIELDS)
    .populate("category", "name slug")
    .populate("seller", "name image sellerVerification.status")
    .lean();

  // newest saved first
  return [...ids]
    .reverse()
    .map((id) => products.find((p) => p._id.toString() === id))
    .filter(Boolean);
};

const add = async (userId: string, productId: string) => {
  if (!Types.ObjectId.isValid(productId)) throw new AppError(400, "Invalid product id");

  const product = await Product.findOne({ _id: productId, status: "approved" }).select("seller").lean();
  if (!product) throw new AppError(404, "This product isn't available");
  if (product.seller.toString() === userId) throw new AppError(400, "You can't save your own product");

  // the size check lives in the query, so two quick clicks can't push it past the limit
  const result = await User.updateOne(
    { _id: userId, [`wishlist.${MAX_ITEMS - 1}`]: { $exists: false } },
    { $addToSet: { wishlist: product._id } }
  );

  if (result.matchedCount === 0) {
    const ids = await readIds(userId);
    if (!ids.includes(productId)) {
      throw new AppError(400, `Your wishlist is full (${MAX_ITEMS} items). Remove a few to save more.`);
    }
  }

  return readIds(userId);
};

const remove = async (userId: string, productId: string) => {
  if (!Types.ObjectId.isValid(productId)) throw new AppError(400, "Invalid product id");
  await User.updateOne({ _id: userId }, { $pull: { wishlist: new Types.ObjectId(productId) } });
  return readIds(userId);
};

export const WishlistService = { getIds, getWishlist, add, remove };