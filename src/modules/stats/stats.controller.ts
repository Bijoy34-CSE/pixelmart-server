import { Request, Response } from "express";
import { StatsService } from "./stats.service";
import { sendResponse } from "../../utils/sendResponse";

const buyerStats = async (req: Request, res: Response) => {
  const data = await StatsService.getBuyerStats(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Buyer stats fetched", data });
};

export const StatsController = { buyerStats };