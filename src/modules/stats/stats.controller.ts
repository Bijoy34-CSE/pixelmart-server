import { Request, Response } from "express";
import { StatsService } from "./stats.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

const buyerStats = async (req: Request, res: Response) => {
  const data = await StatsService.getBuyerStats(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Buyer stats fetched", data });
};

const sellerStats = async (req: Request, res: Response) => {
  const data = await StatsService.getSellerStats(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Seller stats fetched", data });
};

const sellerSales = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const { items, meta } = await StatsService.getSellerSales(req.user!.id, page, limit);
  sendResponse(res, { statusCode: 200, message: "Sales fetched", data: items, meta });
};

const sellerEarnings = async (req: Request, res: Response) => {
  const data = await StatsService.getSellerEarnings(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Earnings fetched", data });
};

const adminStats = async (_req: Request, res: Response) => {
  const data = await StatsService.getAdminStats();
  sendResponse(res, { statusCode: 200, message: "Admin stats fetched", data });
};

export const StatsController = { buyerStats, sellerStats, sellerSales, sellerEarnings, adminStats };