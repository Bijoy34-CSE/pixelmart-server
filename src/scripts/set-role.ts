import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { User, USER_ROLES, UserRole } from "../modules/user/user.model";

// usage: npm run set-role -- someone@example.com admin
const run = async () => {
  const [email, role] = process.argv.slice(2);

  if (!email || !USER_ROLES.includes(role as UserRole)) {
    console.log("Usage: npm run set-role -- <email> <admin|seller|buyer>");
    process.exit(1);
  }

  await connectDB();
  const user = await User.findOneAndUpdate({ email }, { role }, { returnDocument: "after" });

  console.log(user ? `${user.email} is now ${user.role}` : `No user found with ${email}`);
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});