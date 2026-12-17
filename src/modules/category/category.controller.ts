import { Request, Response } from "express";
import { CategoryService } from "./category.service";
import { sendResponse } from "../../utils/sendResponse";

const getActive = async (_req: Request, res: Response) => {
  const data = await CategoryService.getActiveCategories();
  sendResponse(res, { statusCode: 200, message: "Categories fetched", data });
};

const getAll = async (_req: Request, res: Response) => {
  const data = await CategoryService.getAllCategories();
  sendResponse(res, { statusCode: 200, message: "All categories fetched", data });
};

const create = async (req: Request, res: Response) => {
  const data = await CategoryService.createCategory(req.body);
  sendResponse(res, { statusCode: 201, message: "Category created", data });
};

const update = async (req: Request<{ id: string }>, res: Response) => {
  const data = await CategoryService.updateCategory(req.params.id, req.body);
  sendResponse(res, { statusCode: 200, message: "Category updated", data });
};

const remove = async (req: Request<{ id: string }>, res: Response) => {
  await CategoryService.deleteCategory(req.params.id);
  sendResponse(res, { statusCode: 200, message: "Category deleted" });
};

export const CategoryController = { getActive, getAll, create, update, remove };