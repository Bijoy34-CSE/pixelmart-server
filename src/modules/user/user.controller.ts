import { Request, Response } from "express";
import { User } from "./user.model";
import { UserService } from "./user.service";
import AppError from "../../utils/AppError";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

type IdParams = { id: string };

const queryString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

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

const listUsers = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const { items, meta } = await UserService.listUsers(
    { search: queryString(req.query.search), role: queryString(req.query.role), status: queryString(req.query.status) },
    page,
    limit
  );
  sendResponse(res, { statusCode: 200, message: "Users fetched", data: items, meta });
};

const getUserDetails = async (req: Request<IdParams>, res: Response) => {
  const data = await UserService.getUserDetails(req.params.id);
  sendResponse(res, { statusCode: 200, message: "User fetched", data });
};

const changeRole = async (req: Request<IdParams>, res: Response) => {
  const data = await UserService.changeRole(req.user!.id, req.params.id, req.body.role);
  sendResponse(res, { statusCode: 200, message: `Role changed to ${req.body.role}`, data });
};

const changeStatus = async (req: Request<IdParams>, res: Response) => {
  const data = await UserService.changeStatus(req.user!.id, req.params.id, req.body.status);
  const message = req.body.status === "blocked" ? "User blocked and signed out" : "User unblocked";
  sendResponse(res, { statusCode: 200, message, data });
};

export const UserController = { getMe, getFeaturedSellers, listUsers, getUserDetails, changeRole, changeStatus };