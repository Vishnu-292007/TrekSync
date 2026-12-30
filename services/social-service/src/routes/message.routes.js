import express from "express";
import { sendMessageController, getMessagesController, deleteMessageController } from "../controllers/message.controller.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
});
router.post(
    "/groups/:groupId/messages",
    authMiddleware,
    sendMessageController
);

router.get(
    "/groups/:groupId/messages",
    authMiddleware,
    getMessagesController
);

router.delete(
    "/messages/:messageId",
    authMiddleware,
    deleteMessageController
);

export default router;
