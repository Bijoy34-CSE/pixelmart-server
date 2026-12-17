import { RequestHandler } from "express";
import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from "jose";
import { config } from "../config";
import AppError from "../utils/AppError";
import { User, UserRole } from "../modules/user/user.model";

// jose caches these keys and only refetches when it sees an unknown key id
const jwks = createRemoteJWKSet(new URL(`${config.authUrl}/api/auth/jwks`));

export const verifyToken: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(401, "Please log in to continue");
  }

  const token = header.slice(7);
  let userId: string | undefined;

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: config.authUrl,
      audience: config.authUrl,
    });
    userId = payload.sub;
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) {
      throw new AppError(401, "Your session has expired, please log in again");
    }
    throw new AppError(401, "Invalid authentication token");
  }

  if (!userId) throw new AppError(401, "Invalid authentication token");

  // role and status are read fresh from the db, so admin changes apply right away
  const user = await User.findById(userId).lean();
  if (!user) throw new AppError(401, "Account not found");
  if (user.status === "blocked") {
    throw new AppError(403, "Your account has been blocked. Please contact support.");
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: (user.role ?? "buyer") as UserRole,
  };
  next();
};

const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw new AppError(401, "Please log in to continue");
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, "You don't have permission to do this");
    }
    next();
  };

export const verifyAdmin = requireRole("admin");
export const verifySeller = requireRole("seller");
export const verifyBuyer = requireRole("buyer");