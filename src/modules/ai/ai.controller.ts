import { Request, Response } from "express";
import { AiService } from "./ai.service";
import { sendResponse } from "../../utils/sendResponse";

const recommend = async (req: Request, res: Response) => {
  const data = await AiService.recommend(req.body.query);
  sendResponse(res, { statusCode: 200, message: "Recommendations ready", data });
};

export const AiController = { recommend };