import { Request, Response } from "express";
import { AdminProductService } from "./admin-product.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

type IdParams = { id: string };

const queryString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

const list = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const { items, meta } = await AdminProductService.listAll(
    { status: queryString(req.query.status), search: queryString(req.query.search) },
    page,
    limit
  );
  sendResponse(res, { statusCode: 200, message: "Products fetched", data: items, meta });
};

const details = async (req: Request<IdParams>, res: Response) => {
  const data = await AdminProductService.getById(req.params.id);
  sendResponse(res, { statusCode: 200, message: "Product fetched", data });
};

const moderate = async (req: Request<IdParams>, res: Response) => {
  const data = await AdminProductService.moderate(req.params.id, req.body.action, req.body.reason);
  const messages = { approve: "Product approved", reject: "Product rejected", archive: "Product archived" };
  sendResponse(res, { statusCode: 200, message: messages[req.body.action as keyof typeof messages], data });
};

const remove = async (req: Request<IdParams>, res: Response) => {
  const data = await AdminProductService.remove(req.params.id);
  const message = data.archived ? "Product has sales, so it was archived instead" : "Product deleted";
  sendResponse(res, { statusCode: 200, message, data });
};

export const AdminProductController = { list, details, moderate, remove };