import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ["direct", "group"],
    required: true
  },
  participants: {
    type: [{ type: String, lowercase: true }],
    default: [],
    required: true,
    validate: {
      validator(users) {
        if (!Array.isArray(users)) return false;
        // During an upsert Mongoose binds the validator to the query.
        const type = this instanceof mongoose.Query ? this.getFilter().type : this.type;
        if (type === "group") return users.length === 0;

        return users.length === 2 &&
          users[0] !== users[1] &&
          users.every(id => mongoose.isObjectIdOrHexString(id));
      },
      message: "Invalid conversation participants"
    }
  },
  directKey: {
    type: String,
    required() {
      return this.type === "direct";
    }
  },
  groupId: {
    type: String,
    trim: true,
    required() {
      return this.type === "group";
    }
  }
}, {
  timestamps: true
});

conversationSchema.pre("validate", function () {
  if (this.type === "direct") {
    // Both participants must resolve to the same conversation in either order.
    this.directKey = [...(this.participants ?? [])].sort().join("_");
    this.groupId = undefined;
  } else {
    this.directKey = undefined;
  }
});

conversationSchema.index(
  { directKey: 1 },
  { unique: true, partialFilterExpression: { type: "direct" } }
);
conversationSchema.index(
  { groupId: 1 },
  { unique: true, partialFilterExpression: { type: "group" } }
);
conversationSchema.index({ participants: 1 });

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;
