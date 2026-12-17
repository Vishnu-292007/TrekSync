import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { registerUser, loginUser } from "../controllers/user.controller.js";
const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/profile", authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authenticated successfully",
    data: {
      userId: req.userId,
    },
  });
});
export default router;
