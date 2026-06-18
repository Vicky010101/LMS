const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
});

const aiChatSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    problemId: { type: String, default: null }, // null for general chat
    problemTitle: { type: String, default: '' },
    messages: [messageSchema],
    model: { type: String, default: '' },
    totalRequests: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Index for analytics queries
aiChatSchema.index({ userId: 1, problemId: 1 });
aiChatSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AiChat', aiChatSchema, 'ai_chats');
