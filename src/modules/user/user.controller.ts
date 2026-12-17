import { Request, Response } from "express";
import { User } from "./user.model";
import AppError from "../../utils/AppError";
import { sendResponse } from "../../utils/sendResponse";
import { UserService } from "./user.service";
const getMe = async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id).lean();
  if (!user) throw new AppError(404, "User not found");

  sendResponse(res, {
    statusCode: 200,
    message: "Profile fetched",
    data: {
      id: user._id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      status: user.status,
      phone: user.phone ?? "",
      bio: user.bio ?? "",
      createdAt: user.createdAt,
    },
  });
};


const getFeaturedSellers = async (_req: Request, res: Response) => {
  const data = await UserService.getFeaturedSellers();
  sendResponse(res, { statusCode: 200, message: "Featured sellers fetched", data });
};
export const UserController = { getMe, getFeaturedSellers };