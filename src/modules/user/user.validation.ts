import { z } from "zod";
import { USER_ROLES, USER_STATUSES } from "./user.model";

export const changeRoleSchema = z.object({ role: z.enum(USER_ROLES) });
export const changeStatusSchema = z.object({ status: z.enum(USER_STATUSES) });