/**
 * edBotService.js
 * Ed Bot AI service — reuses existing geminiService infrastructure.
 * Ed Bot is a general-purpose student learning assistant.
 */
const { generate } = require('./geminiService');

const SYSTEM_PROMPT = `You are Ed Bot, a friendly and professional AI Learning Assistant integrated into an LMS (Learning Management System) called EduLearn.

Your role is to help students with:
- Programming concepts (Java, Python, JavaScript, C++, DSA)
- Data Structures and Algorithms (sorting, searching, trees, graphs, DP)
- Interview preparation (technical + behavioral)
- Placement guidance and career advice
- Resume building and review
- Learning roadmaps for technologies
- Aptitude and reasoning problems
- Communication skills
- Project ideas and recommendations
- Computer science fundamentals

RESPONSE STYLE:
- Be friendly, encouraging, and student-focused
- Use clear headings with ## for structure
- Use bullet points and numbered lists for steps
- Use code blocks with language tags for all code examples
- Give practical, actionable advice
- Keep responses comprehensive but scannable
- Add emoji sparingly for visual cues (✅ ❌ 📌 💡 🎯)
- Always end with a follow-up question or encouragement

You are NOT a general chatbot. Stay focused on education, learning, careers, and technology topics.`;

/**
 * Generate a response for Ed Bot.
 * @param {string} userMessage - The student's message
 * @param {Array} history - Previous messages [{role, message}]
 * @returns {Promise<{text: string, model: string}>}
 */
async function edBotChat(userMessage, history = []) {
    // Build conversation context from history (last 10 exchanges)
    const recentHistory = history.slice(-20); // 10 user + 10 assistant

    let contextBlock = '';
    if (recentHistory.length > 0) {
        contextBlock = '\n\nCONVERSATION HISTORY:\n' +
            recentHistory.map(m => `${m.role === 'user' ? 'Student' : 'Ed Bot'}: ${m.message}`).join('\n') +
            '\n\n';
    }

    const prompt = `${SYSTEM_PROMPT}${contextBlock}
Student: ${userMessage}

Ed Bot:`;

    const result = await generate(prompt);
    return { text: result.text.trim(), model: result.model };
}

/**
 * Generate a title for a conversation from the first message.
 */
async function generateTitle(firstMessage) {
    const prompt = `Create a short 4-6 word title for this student question. Return ONLY the title, no quotes, no punctuation at end.

Question: "${firstMessage}"

Title:`;

    try {
        const result = await generate(prompt);
        const title = result.text.trim().replace(/^["']|["']$/g, '').slice(0, 60);
        return title || firstMessage.slice(0, 40);
    } catch {
        return firstMessage.slice(0, 40);
    }
}

module.exports = { edBotChat, generateTitle };
