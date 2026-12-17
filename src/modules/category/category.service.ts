import { Types } from "mongoose";
import { Category } from "./category.model";
import { CategoryPayload } from "./category.validation";
import AppError from "../../utils/AppError";

// active categories with how many approved products each one has
const getActiveCategories = () =>
  Category.aggregate([
    { $match: { isActive: true } },
    {
      $lookup: {
        from: "products",
        let: { categoryId: "$_id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$category", "$$categoryId"] }, status: "approved" } },
          { $count: "count" },
        ],
        as: "approved",
      },
    },
    {
      $addFields: {
        productCount: { $ifNull: [{ $arrayElemAt: ["$approved.count", 0] }, 0] },
      },
    },
    { $project: { approved: 0, __v: 0 } },
    { $sort: { name: 1 } },
  ]);

const getAllCategories = () => Category.find().sort({ name: 1 }).lean();

const createCategory = (payload: CategoryPayload) => Category.create(payload);

const updateCategory = async (id: string, payload: Partial<CategoryPayload>) => {
  const category = await Category.findById(id);
  if (!category) throw new AppError(404, "Category not found");

  Object.assign(category, payload);
  await category.save(); // save() so the slug hook runs when the name changes
  return category;
};

const deleteCategory = async (id: string) => {
  const inUse = await Category.db
    .collection("products")
    .countDocuments({ category: new Types.ObjectId(id) });

  if (inUse > 0) {
    throw new AppError(409, "This category still has products. Deactivate it instead.");
  }

  const deleted = await Category.findByIdAndDelete(id);
  if (!deleted) throw new AppError(404, "Category not found");
};

export const CategoryService = {
  getActiveCategories,
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};