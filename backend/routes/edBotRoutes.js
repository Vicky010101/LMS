const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/edBotController');

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

const auth = (req, res, next) => {
    const token = req.header('x-auth-token') || req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ msg: 'No token' });
    try { req.user = jwt.verify(token, JWT_SECRET); next(); }
    catch { res.status(401).json({ msg: 'Token invalid' }); }
};

const chatLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 50,
    validate: { xForwardedForHeader: false },
    keyGenerator: (req) => req.user?.id || 'anon',
    handler: (req, res) => res.status(429).json({ msg: '50 Ed Bot messages per hour limit reached.' }),
    skip: () => process.env.NODE_ENV === 'development',
});

router.post('/chat', auth, chatLimit, ctrl.chat);
router.get('/sessions', auth, ctrl.getSessions);
router.get('/session/:sessionId', auth, ctrl.getSession);
router.delete('/session/:sessionId', auth, ctrl.deleteSession);
router.delete('/sessions/all', auth, ctrl.deleteAllSessions);

module.exports = router;
