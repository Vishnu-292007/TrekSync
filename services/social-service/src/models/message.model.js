import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  conversationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Conversation",
    required: true
  },
  senderId: {
    type: String,
    required: true,
    trim: true
  },
  messageType: {
    type: String,
    enum: ["text", "media"],
    default: "text",
    required: true
  },
  content: {
    type: String,
    trim: true,
    required() {
      return this.messageType === "text";
    }
  },
  mediaId: {
    type: String,
    trim: true,
    required() {
      return this.messageType === "media";
    }
  }
}, {
  timestamps: true
});

messageSchema.index({ conversationId: 1, createdAt: -1 });

const Message = mongoose.model("Message", messageSchema);

export default Message;
