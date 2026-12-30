
import mongoose from "mongoose";

const settlementSchema = new mongoose.Schema(
    {
        tripId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Trip",
            required: true,
            index: true
        },
        groupId: {
            type: String,
            required: true
        },
        fromUserId: {
            type: String,
            required: true
        },
        toUserId: {
            type: String,
            required: true
        },
        amountPaise: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Settlement amount must be a valid integer in paise"
            }
        },
        status: {
            type: String,
            enum: ["pending", "settled", "cancelled"],
            default: "pending",
            required: true
        },
        createdBy: {
            type: String,
            required: true
        },
        confirmedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

settlementSchema.index({
    tripId: 1,
    status: 1
});

const Settlement = mongoose.model("Settlement", settlementSchema);

export default Settlement;
