import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import User from "../models/user.model.js";
import Outbox from "../models/outbox.model.js";
import bcrypt from "bcrypt";

const registerUserService = async (name, email, phone, password) => {
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await bcrypt.hash(password, 10);
  const session = await mongoose.startSession();

  try {
    let newUser;

    await session.withTransaction(async () => {
      const existingUser = await User.findOne({
        $or: [{ email: normalizedEmail }, { phone }],
      }).session(session);

      if (existingUser) {
        const error = new Error("User with this email or phone already exists");
        error.statusCode = 409;
        throw error;
      }

      [newUser] = await User.create(
        [
          {
            name,
            email: normalizedEmail,
            phone,
            password: hashedPassword,
          },
        ],
        { session },
      );

      await Outbox.create(
        [
          {
            eventId: randomUUID(),
            eventType: "user.registered",
            source: "user-service",
            version: 1,
            occurredAt: new Date(),
            data: {
              userId: newUser._id.toString(),
              name: newUser.name,
            },
            status: "pending",
          },
        ],
        { session },
      );
    });

    return newUser;
  } catch (error) {
    if (
      error.code === 11000 &&
      (error.keyPattern?.email || error.keyPattern?.phone)
    ) {
      const conflictError = new Error(
        "User with this email or phone already exists",
      );
      conflictError.statusCode = 409;
      throw conflictError;
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

const loginUserService = async (email, password) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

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

export {
  registerUserService,
  loginUserService,
  getUserProfileService,
};
