const EdBotChat = require('../models/EdBotChat');
const { edBotChat, generateTitle } = require('../services/edBotService');
const { v4: uuidv4 } = require('uuid');

// ─── POST /api/edbot/chat ─────────────────────────────────────────────────────
// Send a message and get AI response. Creates session if needed.
exports.chat = async (req, res) => {
    const { message, sessionId } = req.body;
    if (!message?.trim()) return res.status(400).json({ msg: 'Message is required' });

    const userId = req.user.id;
    const sid = sessionId || uuidv4();
    const start = Date.now();

    try {
        // Load or create session
        let session = await EdBotChat.findOne({ userId, sessionId: sid });
        const isNew = !session;

        if (!session) {
            session = new EdBotChat({ userId, sessionId: sid, title: 'New Chat', messages: [] });
        }

        // Get response from AI
        const result = await edBotChat(message.trim(), session.messages);

        // Auto-generate title from first user message
        let title = session.title;
        if (isNew || title === 'New Chat') {
            title = await generateTitle(message.trim());
        }

        // Save to DB
        session.messages.push({ role: 'user', message: message.trim() });
        session.messages.push({ role: 'assistant', message: result.text });
        session.title = title;
        session.updatedAt = new Date();
        await session.save();

        res.json({
            success: true,
            sessionId: sid,
            title,
            response: result.text,
            model: result.model,
            elapsed: Date.now() - start,
            isNew,
        });
    } catch (err) {
        console.error('[EdBot] Chat error:', err.message);
        const friendlyMsg = err.message.includes('quota') ? 'AI quota exceeded, please try again later.'
            : err.message.includes('API key') ? 'AI service configuration error.'
                : err.message.includes('ENOTFOUND') ? 'AI service temporarily unavailable.'
                    : 'Something went wrong. Please try again.';
        res.status(503).json({ success: false, msg: friendlyMsg });
    }
};

// ─── GET /api/edbot/sessions ──────────────────────────────────────────────────
// Get all chat sessions for the user (sidebar list)
exports.getSessions = async (req, res) => {
    try {
        const sessions = await EdBotChat.find({ userId: req.user.id })
            .select('sessionId title updatedAt createdAt messages')
            .sort({ updatedAt: -1 })
            .limit(50)
            .lean();

        const result = sessions.map(s => ({
            sessionId: s.sessionId,
            title: s.title,
            messageCount: s.messages.length,
            lastMessage: s.messages.at(-1)?.message?.slice(0, 60) || '',
            updatedAt: s.updatedAt,
            createdAt: s.createdAt,
        }));

        res.json({ sessions: result });
    } catch (err) {
        res.status(500).json({ msg: 'Failed to load sessions' });
    }
};

// ─── GET /api/edbot/session/:sessionId ───────────────────────────────────────
// Load full message history for a session
exports.getSession = async (req, res) => {
    try {
        const session = await EdBotChat.findOne({
            userId: req.user.id,
            sessionId: req.params.sessionId,
        }).lean();

        if (!session) return res.status(404).json({ msg: 'Session not found' });

        res.json({
            sessionId: session.sessionId,
            title: session.title,
            messages: session.messages,
        });
    } catch (err) {
        res.status(500).json({ msg: 'Failed to load session' });
    }
};

// ─── DELETE /api/edbot/session/:sessionId ────────────────────────────────────
exports.deleteSession = async (req, res) => {
    try {
        await EdBotChat.deleteOne({ userId: req.user.id, sessionId: req.params.sessionId });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ msg: 'Failed to delete session' });
    }
};

// ─── DELETE /api/edbot/sessions/all ──────────────────────────────────────────
exports.deleteAllSessions = async (req, res) => {
    try {
        await EdBotChat.deleteMany({ userId: req.user.id });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ msg: 'Failed to clear history' });
    }
};
