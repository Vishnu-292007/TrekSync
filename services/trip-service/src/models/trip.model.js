
import mongoose from "mongoose";
const tripSchema = new mongoose.Schema({
    groupId: {
        type: String
    },
    title: {
        type: String
    },
    description: {
        type: String
    },
    destination: {
        type: mongoose.Schema.Types.Mixed
    },
    startDate: {
        type: Date
    },
    endDate: {
        type: Date
    },
    createdBy: {
        type: String
    },
    status: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});
const Trip = mongoose.model("Trip", tripSchema);
export default Trip;
