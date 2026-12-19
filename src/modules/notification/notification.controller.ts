import { Request, Response } from "express";
import { NotificationService } from "./notification.service";
import { sendResponse } from "../../utils/sendResponse";

const getMine = async (req: Request, res: Response) => {
  const data = await NotificationService.getMine(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Notifications fetched", data });
};

const markAllRead = async (req: Request, res: Response) => {
  const data = await NotificationService.markAllRead(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "All caught up", data });
};

export const NotificationController = { getMine, markAllRead };