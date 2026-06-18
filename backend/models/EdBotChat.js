const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    role: { type: String, enum: ['user', 'assistant'], required: true },
    message: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
});

const edBotChatSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: String, required: true },
    title: { type: String, default: 'New Chat' },
    messages: [messageSchema],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

edBotChatSchema.index({ userId: 1, updatedAt: -1 });
edBotChatSchema.index({ userId: 1, sessionId: 1 }, { unique: true });

module.exports = mongoose.model('EdBotChat', edBotChatSchema, 'edbot_chats');
