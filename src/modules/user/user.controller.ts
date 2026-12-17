import { Request, Response } from "express";
import { User } from "./user.model";
import AppError from "../../utils/AppError";
import { sendResponse } from "../../utils/sendResponse";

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

export const UserController = { getMe };