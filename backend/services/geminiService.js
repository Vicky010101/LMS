/**
 * geminiService.js — Backend Gemini AI service
 * Uses direct HTTPS to avoid SDK key-format restrictions.
 * Primary model: gemini-2.5-flash  |  Fallback: gemini-2.0-flash
 */
const https = require('https');

const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];
const API_HOST = 'generativelanguage.googleapis.com';

let requestCount = 0;
let workingModel = null;

function getKey() {
    const k = process.env.GEMINI_API_KEY;
    if (!k || k.startsWith('your_')) throw new Error('GEMINI_API_KEY not set in backend .env');
    return k;
}

function init() {
    const k = process.env.GEMINI_API_KEY;
    if (!k || k.startsWith('your_')) {
        console.warn('[Gemini] GEMINI_API_KEY not configured — backend AI disabled, using frontend fallback.');
        return;
    }
    console.log('[Gemini] API key detected ✓');
    console.log('[Gemini] Primary model: gemini-2.5-flash | Fallback: gemini-2.0-flash');
}

/** Raw HTTPS call to Gemini generateContent endpoint */
function callGemini(model, prompt) {
    return new Promise((resolve, reject) => {
        const key = getKey();
        const body = JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
        });

        const path = `/v1beta/models/${model}:generateContent?key=${key}`;
        const req = https.request(
            {
                hostname: API_HOST, path, method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
            },
            (res) => {
                let data = '';
                res.on('data', d => data += d);
                res.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        if (parsed.candidates?.[0]?.content?.parts?.[0]?.text) {
                            resolve({ text: parsed.candidates[0].content.parts[0].text, status: res.statusCode });
                        } else if (parsed.error) {
                            const err = new Error(parsed.error.message || 'Gemini error');
                            err.statusCode = res.statusCode;
                            reject(err);
                        } else {
                            reject(new Error('Empty response from Gemini'));
                        }
                    } catch (e) { reject(e); }
                });
            }
        );
        req.on('error', reject);
        req.setTimeout(25000, () => { req.destroy(); reject(new Error('Gemini request timed out')); });
        req.write(body);
        req.end();
    });
}

/** Try models in order, return first success */
async function generate(prompt) {
    const start = Date.now();
    requestCount++;
    console.log(`[Gemini] Request #${requestCount}`);

    // If we already know a working model, try it first
    const tryList = workingModel
        ? [workingModel, ...MODELS.filter(m => m !== workingModel)]
        : MODELS;

    let lastErr;
    for (const model of tryList) {
        try {
            const result = await callGemini(model, prompt);
            workingModel = model;
            const elapsed = Date.now() - start;
            console.log(`[Gemini] Response from ${model} in ${elapsed}ms`);
            return { text: result.text, model, elapsed };
        } catch (err) {
            lastErr = err;
            const code = err.statusCode;
            if (code === 429) { console.warn(`[Gemini] ${model} quota exceeded, trying next...`); continue; }
            if (code === 404) { console.warn(`[Gemini] ${model} not found, trying next...`); continue; }
            if (code === 400 && err.message.includes('API Key')) throw new Error('Invalid Gemini API key. Check GEMINI_API_KEY in backend .env');
            if (err.message.includes('ENOTFOUND')) throw new Error('BACKEND_UNAVAILABLE');
            console.warn(`[Gemini] ${model} failed (${code || err.message}), trying next...`);
        }
    }

    throw new Error(lastErr?.message === 'BACKEND_UNAVAILABLE'
        ? 'BACKEND_UNAVAILABLE'
        : `All Gemini models failed. Last error: ${lastErr?.message}`
    );
}

/** Build coding-help prompt */
function buildCodingPrompt({ problem, language, code, compilerOutput, failedTestCases, userMessage }) {
    const failed = Array.isArray(failedTestCases) && failedTestCases.length > 0
        ? failedTestCases.slice(0, 3).map((tc, i) =>
            `Test ${i + 1}: Input="${tc.input ?? ''}", Expected="${tc.expectedOutput ?? ''}", Got="${tc.actualOutput ?? ''}"`
        ).join('\n')
        : 'None';

    return `You are an expert AI Coding Mentor in an LMS. GUIDE students — never reveal the full solution unless explicitly asked after multiple failed attempts.

PROBLEM: ${problem?.title || 'Unknown'} (${problem?.difficulty || ''})
DESCRIPTION: ${problem?.description || 'N/A'}

STUDENT CODE (${language}):
\`\`\`${language}
${code || '(no code yet)'}
\`\`\`

COMPILER OUTPUT: ${compilerOutput || 'Not run yet'}
FAILED TEST CASES:
${failed}

MENTOR RULES:
1. Never give the complete solution directly — guide with hints
2. Ask Socratic questions to lead them to the answer
3. Point to the buggy area without fixing it
4. Explain complexity using Big-O notation
5. Be encouraging and concise
6. Use code snippets only to illustrate concepts

STUDENT ASKS: ${userMessage}

Respond with clear, structured guidance:`;
}

function isBackendAvailable() { return !!workingModel || !!process.env.GEMINI_API_KEY; }
function getRequestCount() { return requestCount; }

module.exports = { init, generate, buildCodingPrompt, isBackendAvailable, getRequestCount, MODELS };
