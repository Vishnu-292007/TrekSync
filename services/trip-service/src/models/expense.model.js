import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema(
    {
        tripId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Trip",
            required: true
        },
        groupId: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true,
            trim: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0.01
        },
        category: {
            type: String,
            enum: [
                "Food",
                "Transport",
                "Accommodation",
                "Activities",
                "Shopping",
                "Other"
            ],
            default: "Other"
        },
        expenseDate: {
            type: Date,
            default: Date.now
        },
        paidBy: {
            type: String,
            required: true
        },
        participants: {
            type: [String],
            required: true,
            validate: {
                validator: value => value.length > 0,
                message: "At least one participant is required"
            }
        },
        splits: [
            {
                _id: false,
                userId: {
                    type: String,
                    required: true
                },
                share: {
                    type: Number,
                    required: true,
                    min: 0
                }
            }
        ],
        createdBy: {
            type: String,
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Expense = mongoose.model("Expense", expenseSchema);

export default Expense;
