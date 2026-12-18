import express from "express";
import {
    createTripController,
    getTripsByGroupController,
    getTripByIdController,
    updateTripController,
    deleteTripController
} from "../controllers/trip.controller.js";
const router = express.Router();
router.post("/groups/:groupId/trips", createTripController);
router.get("/groups/:groupId/trips", getTripsByGroupController);
router.get("/trips/:tripId", getTripByIdController);
router.patch("/trips/:tripId", updateTripController);
router.delete("/trips/:tripId", deleteTripController);
export default router;