const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const AiChat = require('../models/AiChat');
const gemini = require('../services/geminiService');

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

// ─── Auth middleware ──────────────────────────────────────────────────────────
const auth = (req, res, next) => {
    const token = req.header('x-auth-token') || req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ msg: 'No token' });
    try { req.user = jwt.verify(token, JWT_SECRET); next(); }
    catch { res.status(401).json({ msg: 'Token invalid' }); }
};

// ─── Rate limit: 20 AI requests per student per hour ─────────────────────────
const aiLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 20,
    validate: { xForwardedForHeader: false },
    keyGenerator: (req) => req.user?.id || 'anon',
    handler: (req, res) => res.status(429).json({ msg: 'Rate limit: 20 AI requests per hour.' }),
    skip: () => process.env.NODE_ENV === 'development',
});

// ─── GET /api/ai/status ───────────────────────────────────────────────────────
router.get('/status', (req, res) => {
    res.json({
        status: 'ok',
        backendAI: gemini.isBackendAvailable(),
        model: gemini.MODEL_PRIMARY,
        totalRequests: gemini.getRequestCount(),
        keyConfigured: !!process.env.GEMINI_API_KEY,
        // Tell frontend whether it should call Gemini directly
        useFrontendFallback: !gemini.isBackendAvailable(),
    });
});

// ─── POST /api/ai/test ────────────────────────────────────────────────────────
router.post('/test', async (req, res) => {
    try {
        const result = await gemini.generate('Say: Hello from Gemini 2.0 Flash');
        res.json({ success: true, response: result.text, model: result.model, elapsed: result.elapsed });
    } catch (err) {
        if (err.message === 'BACKEND_UNAVAILABLE') {
            return res.json({ success: false, backendUnavailable: true, msg: 'Backend AI unavailable — use frontend Gemini.' });
        }
        res.status(503).json({ success: false, error: err.message });
    }
});

// ─── POST /api/ai/coding-help ─────────────────────────────────────────────────
// If backend Gemini is unavailable, returns a structured prompt so the
// frontend can call Gemini directly with the enriched context.
router.post('/coding-help', auth, aiLimit, async (req, res) => {
    const { problem, language, code, compilerOutput, failedTestCases, message } = req.body;
    if (!message?.trim()) return res.status(400).json({ msg: 'message is required' });

    const start = Date.now();
    const problemId = String(problem?._id || problem?.id || 'general');

    // Always save the user message to MongoDB
    const saveUserMsg = async () => {
        try {
            await AiChat.findOneAndUpdate(
                { userId: req.user.id, problemId },
                {
                    $push: { messages: { role: 'user', content: message.trim() } },
                    $set: { problemTitle: problem?.title || '', updatedAt: new Date() },
                    $setOnInsert: { userId: req.user.id, problemId },
                    $inc: { totalRequests: 1 },
                },
                { upsert: true }
            );
        } catch { /* non-fatal */ }
    };

    const saveAIMsg = async (content, model) => {
        try {
            await AiChat.findOneAndUpdate(
                { userId: req.user.id, problemId },
                { $push: { messages: { role: 'assistant', content } }, $set: { model } }
            );
        } catch { /* non-fatal */ }
    };

    await saveUserMsg();

    // Build the enriched prompt regardless of backend/frontend path
    const prompt = gemini.buildCodingPrompt({
        problem, language: language || 'python',
        code: code || '', compilerOutput: compilerOutput || '',
        failedTestCases: failedTestCases || [],
        userMessage: message.trim(),
    });

    // Try backend Gemini first
    try {
        const result = await gemini.generate(prompt);
        await saveAIMsg(result.text, result.model);
        return res.json({
            success: true,
            response: result.text,
            model: result.model,
            elapsed: Date.now() - start,
            source: 'backend',
        });
    } catch (err) {
        if (err.message !== 'BACKEND_UNAVAILABLE') {
            // Real Gemini error (quota, network, etc.) — surface it
            const msg = err.message.includes('429') ? 'Gemini quota exceeded. Try again later.'
                : err.message.includes('400') ? 'Invalid Gemini API key.'
                    : err.message.includes('ENOTFOUND') ? 'Cannot reach Gemini API.'
                        : err.message;
            return res.status(503).json({ success: false, msg });
        }
    }

    // Backend unavailable → tell frontend to call Gemini directly with the prompt
    return res.json({
        success: false,
        backendUnavailable: true,
        prompt,          // <-- frontend uses this to call Gemini directly
        msg: 'Backend AI unavailable — calling Gemini from browser.',
        source: 'frontend-fallback',
    });
});

// ─── POST /api/ai/chat ────────────────────────────────────────────────────────
router.post('/chat', auth, aiLimit, async (req, res) => {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ msg: 'message is required' });

    const start = Date.now();
    const prompt = `You are a helpful LMS AI assistant. Be concise and educational.\n\nUser: ${message.trim()}\nAssistant:`;

    try {
        const result = await gemini.generate(prompt);
        res.json({ success: true, response: result.text, model: result.model, elapsed: Date.now() - start, source: 'backend' });
    } catch (err) {
        if (err.message === 'BACKEND_UNAVAILABLE') {
            return res.json({ success: false, backendUnavailable: true, prompt, msg: 'Use frontend fallback.' });
        }
        res.status(503).json({ success: false, msg: err.message });
    }
});

// ─── GET /api/ai/history/:problemId ──────────────────────────────────────────
router.get('/history/:problemId', auth, async (req, res) => {
    try {
        const chat = await AiChat.findOne({ userId: req.user.id, problemId: req.params.problemId });
        res.json({ messages: chat?.messages || [] });
    } catch { res.status(500).json({ msg: 'Failed to load history' }); }
});

// ─── GET /api/ai/analytics ────────────────────────────────────────────────────
router.get('/analytics', auth, async (req, res) => {
    if (req.user.role !== 'faculty') return res.status(403).json({ msg: 'Faculty only' });
    try {
        const [totalChats, agg, topProblems, activeUsers] = await Promise.all([
            AiChat.countDocuments(),
            AiChat.aggregate([{ $group: { _id: null, total: { $sum: '$totalRequests' } } }]),
            AiChat.aggregate([
                { $match: { problemId: { $ne: 'general' } } },
                { $group: { _id: '$problemTitle', count: { $sum: '$totalRequests' } } },
                { $sort: { count: -1 } }, { $limit: 10 },
            ]),
            AiChat.distinct('userId').then(ids => ids.length),
        ]);
        res.json({ totalChats, totalRequests: agg[0]?.total || 0, topProblems, activeUsers, serverRequests: gemini.getRequestCount() });
    } catch { res.status(500).json({ msg: 'Analytics failed' }); }
});

module.exports = router;
