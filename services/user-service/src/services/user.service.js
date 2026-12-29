import User from "../models/user.model.js";
import bcrypt from "bcrypt";
const registerUserService = async (name, email, phone, password) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { phone: phone }],
  });
  if (existingUser) {
    const error = new Error("User with this email or phone already exists");
    error.statusCode = 409;
    throw error;
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = await User.create({
    name,
    email: normalizedEmail,
    phone,
    password: hashedPassword,
  });
  return newUser;
};
const loginUserService = async (email, password) => {
  const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
  if (
    !existingUser ||
    !(await bcrypt.compare(password, existingUser.password))
  ) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  return existingUser;
};
const getUserProfileService = async (userId) => {
  const user = await User.findById(userId).select("-password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  return user;
};

export { registerUserService, loginUserService, getUserProfileService };
