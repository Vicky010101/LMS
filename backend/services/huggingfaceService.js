const axios = require('axios');

// ─── Model priority list ──────────────────────────────────────────────────────
const MODELS = [
    'deepseek-ai/DeepSeek-R1',
    'Qwen/Qwen2.5-Coder-32B-Instruct',
    'mistralai/Mistral-7B-Instruct-v0.3',
];

const HF_API_URL = 'https://api-inference.huggingface.co/models';
const TIMEOUT_MS = 30000;

let requestCount = 0;

function getApiKey() {
    const key = process.env.HUGGINGFACE_API_KEY;
    if (!key || key === 'your_huggingface_api_key') {
        throw new Error('HUGGINGFACE_API_KEY not configured in .env');
    }
    return key;
}

/**
 * Build a prompt in instruction format compatible with most HF models.
 */
function buildPrompt(systemText, userMessage) {
    return `<s>[INST] <<SYS>>\n${systemText}\n<</SYS>>\n\n${userMessage} [/INST]`;
}

/**
 * Call a single HF model, return { text, model } or throw.
 */
async function callModel(modelId, prompt, maxTokens = 800) {
    const apiKey = getApiKey();
    const start = Date.now();

    const response = await axios.post(
        `${HF_API_URL}/${modelId}`,
        {
            inputs: prompt,
            parameters: {
                max_new_tokens: maxTokens,
                temperature: 0.7,
                top_p: 0.9,
                do_sample: true,
                return_full_text: false,
            },
        },
        {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: TIMEOUT_MS,
        }
    );

    const elapsed = Date.now() - start;
    requestCount++;
    console.log(`[AI] Model: ${modelId} | Request #${requestCount} | ${elapsed}ms`);

    const data = response.data;

    // HF returns either an array or object with generated_text
    let text = '';
    if (Array.isArray(data) && data[0]?.generated_text) {
        text = data[0].generated_text;
    } else if (data?.generated_text) {
        text = data.generated_text;
    } else if (typeof data === 'string') {
        text = data;
    }

    // Strip the echoed prompt if model returns it
    if (text.includes('[/INST]')) {
        text = text.split('[/INST]').pop().trim();
    }

    if (!text) throw new Error('Empty response from model');

    return { text, model: modelId, elapsed };
}

/**
 * Try models in order, return first successful response.
 */
async function queryWithFallback(prompt, maxTokens = 800) {
    let lastError = null;

    for (const modelId of MODELS) {
        try {
            console.log(`[AI] Trying model: ${modelId}`);
            const result = await callModel(modelId, prompt, maxTokens);
            console.log(`[AI] Success with: ${modelId}`);
            return result;
        } catch (err) {
            lastError = err;
            const status = err?.response?.status;

            if (status === 401) {
                throw new Error('Invalid Hugging Face API key. Check HUGGINGFACE_API_KEY in .env');
            }
            if (status === 503 || status === 504 || err.code === 'ECONNABORTED') {
                console.warn(`[AI] Model ${modelId} unavailable (${status || err.code}), trying next...`);
                continue;
            }
            if (status === 429) {
                console.warn(`[AI] Rate limit on ${modelId}, trying next...`);
                continue;
            }

            console.warn(`[AI] Model ${modelId} failed: ${err.message}, trying next...`);
        }
    }

    throw new Error(
        `All AI models unavailable. Last error: ${lastError?.message || 'unknown'}. ` +
        'Please try again in a few minutes.'
    );
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * General chat — used by /api/ai/chat
 */
async function chat(userMessage) {
    const system = `You are a helpful AI assistant embedded in an LMS (Learning Management System). 
Be concise, helpful, and educational. Format code blocks with triple backticks.`;

    const prompt = buildPrompt(system, userMessage);
    return queryWithFallback(prompt, 512);
}

/**
 * Coding help — used by /api/ai/coding-help
 */
async function codingHelp({ problem, language, code, compilerOutput, failedTestCases, userMessage }) {
    const failedSummary = Array.isArray(failedTestCases) && failedTestCases.length > 0
        ? failedTestCases.slice(0, 3).map((tc, i) =>
            `Test ${i + 1}: Input="${tc.input ?? ''}", Expected="${tc.expectedOutput ?? ''}", Got="${tc.actualOutput ?? ''}"`
        ).join('\n')
        : 'None';

    const system = `You are an expert AI Coding Mentor in an LMS. Your role is to GUIDE students — never give complete solutions unless they explicitly ask after multiple attempts.

PROBLEM: ${problem?.title || 'Unknown'}
DESCRIPTION: ${problem?.description || 'Not provided'}
DIFFICULTY: ${problem?.difficulty || 'Unknown'}

STUDENT CODE (${language}):
\`\`\`${language}
${code || '(no code yet)'}
\`\`\`

COMPILER OUTPUT: ${compilerOutput || 'Not run yet'}
FAILED TEST CASES:
${failedSummary}

MENTOR RULES:
1. Guide with hints, not direct answers
2. Use Socratic questioning
3. Point to the buggy area — don't fix it for them
4. Explain complexity with Big-O notation
5. Be encouraging
6. Use code snippets only to illustrate concepts
7. Keep responses focused and under 400 words`;

    const prompt = buildPrompt(system, userMessage || 'Please help me with this problem.');
    return queryWithFallback(prompt, 800);
}

/**
 * Test endpoint helper
 */
async function testConnection() {
    const prompt = buildPrompt('You are a helpful assistant.', 'Say: Hello from HuggingFace AI');
    return queryWithFallback(prompt, 50);
}

function getRequestCount() {
    return requestCount;
}

module.exports = { chat, codingHelp, testConnection, getRequestCount, MODELS };
