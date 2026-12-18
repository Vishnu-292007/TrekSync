import express from "express";
import { createGroupController,getGroupDetailsController } from "../controllers/groupcontroller.js";
import authMiddleware from "../middleware/auth.js";
import { validateCreateGroup } from "../middleware/validation.js";
import { requireGroupMember } from "../middleware/permission.js";

const router = express.Router();

router.post("/", authMiddleware, validateCreateGroup, createGroupController);
router.get("/:groupId", authMiddleware, requireGroupMember, getGroupDetailsController);

export default router;