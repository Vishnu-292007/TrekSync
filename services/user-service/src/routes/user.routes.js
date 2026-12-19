import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import {
  registerUser,
  loginUser,
  getUserProfile,
} from "../controllers/user.controller.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/profile", authMiddleware, getUserProfile);

export default router;
