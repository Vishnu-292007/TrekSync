
import express from "express";
import {
    createTripController,
    getTripsByGroupController,
    getTripByIdController,
    updateTripController,
    deleteTripController
} from "../controllers/trip.controller.js";

import authMiddleware from "../middleware/authMiddleware.js";
import { addParticipant, removeParticipant, listParticipants } from "../controllers/participants.controller.js";

const router = express.Router();

router.post("/groups/:groupId/trips", authMiddleware, createTripController);

router.get("/groups/:groupId/trips", authMiddleware, getTripsByGroupController);
router.get("/trips/:tripId", authMiddleware, getTripByIdController);
router.get("/trips/:tripId/participants", authMiddleware, listParticipants);
router.post("/trips/:tripId/participants", authMiddleware, addParticipant);
router.delete("/trips/:tripId/participants/:userId", authMiddleware, removeParticipant);
router.patch("/trips/:tripId", authMiddleware, updateTripController);

router.delete("/trips/:tripId", authMiddleware, deleteTripController);

export default router;
