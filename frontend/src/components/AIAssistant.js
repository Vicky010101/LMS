import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Bot, Send, X, Trash2, Lightbulb, Bug, BarChart3,
    GitBranch, Zap, Copy, Check, RefreshCw, Code2
} from 'lucide-react';
import { aiCodingHelp, getAiHistory } from '../api';

const GEMINI_KEY = process.env.REACT_APP_GEMINI_API_KEY;
const GEMINI_MODEL = 'gemini-2.0-flash';

// ─── Direct Gemini call (frontend fallback when backend AI is unavailable) ────
async function callGeminiFrontend(prompt) {
    if (!GEMINI_KEY) throw new Error('Gemini API key not configured in frontend .env');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
        }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Gemini error ${res.status}`);
    }
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';
}

// ─── Quick action presets ─────────────────────────────────────────────────────
const QUICK_ACTIONS = [
    { id: 'explain', label: 'Explain My Code', icon: Code2, color: '#6366F1', prompt: 'Explain what my current code does step by step.' },
    { id: 'bug', label: 'Find Bug', icon: Bug, color: '#EF4444', prompt: 'Find the bug in my code and point me to the problematic area without fixing it.' },
    { id: 'complexity', label: 'Analyze Complexity', icon: BarChart3, color: '#3B82F6', prompt: 'Analyze the time and space complexity of my current code using Big-O notation.' },
    { id: 'hint', label: 'Generate Hints', icon: Lightbulb, color: '#F59E0B', prompt: 'Give me a progressive hint to solve this problem without revealing the full solution.' },
    { id: 'review', label: 'Review Solution', icon: GitBranch, color: '#8B5CF6', prompt: 'Review my code for correctness, readability, and best practices.' },
    { id: 'testcase', label: 'Explain Failed Tests', icon: Zap, color: '#22C55E', prompt: 'Explain why my failed test cases are failing and what I should fix.' },
];

// ─── Markdown renderer ────────────────────────────────────────────────────────
function renderMarkdown(text, isDark) {
    if (!text) return null;
    const lines = text.split('\n');
    const elements = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        // Fenced code block
        if (line.startsWith('```')) {
            const lang = line.slice(3).trim();
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].startsWith('```')) {
                codeLines.push(lines[i]);
                i++;
            }
            const codeStr = codeLines.join('\n');
            elements.push(
                <CodeBlock key={`code-${i}`} code={codeStr} lang={lang} isDark={isDark} />
            );
            i++;
            continue;
        }

        if (line.match(/^[-*]\s/)) {
            const items = [];
            while (i < lines.length && lines[i].match(/^[-*]\s/)) {
                items.push(<li key={i} style={{ marginBottom: 3 }}>{inlineFormat(lines[i].slice(2), isDark)}</li>);
                i++;
            }
            elements.push(<ul key={`ul-${i}`} style={{ paddingLeft: 18, margin: '4px 0', fontSize: 12.5 }}>{items}</ul>);
            continue;
        }

        if (line.match(/^\d+\.\s/)) {
            const items = [];
            while (i < lines.length && lines[i].match(/^\d+\.\s/)) {
                items.push(<li key={i} style={{ marginBottom: 3 }}>{inlineFormat(lines[i].replace(/^\d+\.\s/, ''), isDark)}</li>);
                i++;
            }
            elements.push(<ol key={`ol-${i}`} style={{ paddingLeft: 18, margin: '4px 0', fontSize: 12.5 }}>{items}</ol>);
            continue;
        }

        if (line.startsWith('### ')) {
            elements.push(<div key={i} style={{ fontWeight: 700, fontSize: 12.5, margin: '8px 0 3px', color: '#818CF8' }}>{line.slice(4)}</div>);
            i++; continue;
        }
        if (line.startsWith('## ')) {
            elements.push(<div key={i} style={{ fontWeight: 700, fontSize: 13, margin: '10px 0 4px', color: '#A78BFA' }}>{line.slice(3)}</div>);
            i++; continue;
        }
        if (line.startsWith('# ')) {
            elements.push(<div key={i} style={{ fontWeight: 800, fontSize: 14, margin: '10px 0 4px', color: '#C4B5FD' }}>{line.slice(2)}</div>);
            i++; continue;
        }

        if (line.startsWith('---') || line.startsWith('***')) {
            elements.push(<hr key={i} style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.1)', margin: '8px 0' }} />);
            i++; continue;
        }

        if (line.trim() === '') {
            elements.push(<div key={i} style={{ height: 5 }} />);
            i++; continue;
        }

        elements.push(<div key={i} style={{ lineHeight: 1.65, marginBottom: 2, fontSize: 12.5 }}>{inlineFormat(line, isDark)}</div>);
        i++;
    }
    return elements;
}

function inlineFormat(text, isDark) {
    const parts = [];
    let remaining = text;
    let idx = 0;

    while (remaining.length > 0) {
        const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
        const codeMatch = remaining.match(/`([^`]+)`/);
        const italicMatch = remaining.match(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/);

        const candidates = [boldMatch, codeMatch, italicMatch].filter(Boolean);
        if (candidates.length === 0) {
            parts.push(<span key={idx++}>{remaining}</span>);
            break;
        }
        const first = candidates.sort((a, b) => a.index - b.index)[0];

        if (first.index > 0) {
            parts.push(<span key={idx++}>{remaining.slice(0, first.index)}</span>);
        }

        if (first === boldMatch) {
            parts.push(<strong key={idx++} style={{ color: '#F0ABFC', fontWeight: 700 }}>{first[1]}</strong>);
        } else if (first === codeMatch) {
            parts.push(
                <code key={idx++} style={{
                    background: isDark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.08)',
                    padding: '1px 5px', borderRadius: 3,
                    fontFamily: "'Fira Code', monospace", fontSize: '0.88em',
                    color: isDark ? '#86EFAC' : '#166534',
                }}>{first[1]}</code>
            );
        } else {
            parts.push(<em key={idx++} style={{ color: '#FDA4AF' }}>{first[1]}</em>);
        }

        remaining = remaining.slice(first.index + first[0].length);
    }
    return parts;
}

// ─── Code block with copy button ─────────────────────────────────────────────
function CodeBlock({ code, lang, isDark }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <div style={{
            background: isDark ? '#0d1117' : '#1e293b',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 8, margin: '8px 0', overflow: 'hidden',
        }}>
            <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '5px 12px', background: 'rgba(255,255,255,0.05)',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
            }}>
                <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace' }}>{lang || 'code'}</span>
                <button onClick={handleCopy} style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: copied ? '#4ade80' : '#94a3b8', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11,
                }}>
                    {copied ? <Check size={11} /> : <Copy size={11} />}
                    {copied ? 'Copied' : 'Copy'}
                </button>
            </div>
            <pre style={{
                margin: 0, padding: '12px 14px',
                fontFamily: "'Fira Code', 'Cascadia Code', monospace",
                fontSize: 12, color: '#a5f3fc', overflowX: 'auto',
                whiteSpace: 'pre', lineHeight: 1.6,
            }}>{code}</pre>
        </div>
    );
}

// ─── Typing dots animation ────────────────────────────────────────────────────
function TypingDots({ isDark }) {
    const bg = isDark ? '#1e293b' : '#f1f5f9';
    const border = isDark ? '#334155' : '#e2e8f0';
    return (
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <div style={{
                width: 26, height: 26, borderRadius: '50%',
                background: 'linear-gradient(135deg, #1e293b, #0f172a)',
                border: '1px solid #4f46e5',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
                <Bot size={13} color="#818CF8" />
            </div>
            <div style={{
                padding: '10px 14px', background: bg, border: `1px solid ${border}`,
                borderRadius: '4px 14px 14px 14px',
            }}>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    {[0, 1, 2].map(i => (
                        <div key={i} style={{
                            width: 6, height: 6, borderRadius: '50%', background: '#818CF8',
                            animation: `aiBounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                        }} />
                    ))}
                </div>
            </div>
        </div>
    );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────
function MessageSkeleton({ isDark }) {
    const bg = isDark ? '#1e293b' : '#f1f5f9';
    return (
        <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ width: 26, height: 26, borderRadius: '50%', background: isDark ? '#334155' : '#e2e8f0', flexShrink: 0 }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {[80, 60, 40].map(w => (
                    <div key={w} style={{
                        height: 12, borderRadius: 6, background: bg,
                        width: `${w}%`, animation: 'shimmer 1.5s ease-in-out infinite',
                    }} />
                ))}
            </div>
        </div>
    );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function AIAssistant({ problem, code, language, testResults, isDark, isOpen, onClose }) {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [retrying, setRetrying] = useState(false);
    const [lastPayload, setLastPayload] = useState(null);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const chatKey = problem?._id || 'default';

    // ── Load history from backend when problem changes ──
    useEffect(() => {
        if (!problem?._id) return;

        // Check sessionStorage first (instant load)
        const cached = sessionStorage.getItem(`ai_chat_${problem._id}`);
        if (cached) {
            try { setMessages(JSON.parse(cached)); return; } catch { }
        }

        // Fetch from backend
        getAiHistory(problem._id).then(data => {
            if (data.messages?.length > 0) {
                setMessages(data.messages.map(m => ({ ...m, timestamp: new Date(m.timestamp).getTime() })));
            } else {
                setMessages([{
                    role: 'assistant',
                    content: `Hi! I'm your **AI Coding Mentor** for **${problem.title}**.\n\nI can help you with:\n- **Hints** — progressive guidance without spoilers\n- **Debugging** — find what's wrong in your code\n- **Code Review** — best practices & improvements\n- **Complexity** — Big-O analysis\n- **Edge Cases** — catch corner cases\n\nUse the quick actions above or type your question!`,
                    timestamp: Date.now()
                }]);
            }
        }).catch(() => {
            setMessages([{
                role: 'assistant',
                content: `Hi! I'm your AI Coding Mentor for **${problem.title}**. How can I help?`,
                timestamp: Date.now()
            }]);
        });
    }, [chatKey]); // eslint-disable-line

    // Save to sessionStorage on message change
    useEffect(() => {
        if (!problem?._id || messages.length === 0) return;
        sessionStorage.setItem(`ai_chat_${problem._id}`, JSON.stringify(messages));
    }, [messages, problem]);

    // Auto scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, loading]);

    useEffect(() => {
        if (isOpen) setTimeout(() => inputRef.current?.focus(), 120);
    }, [isOpen]);

    const buildPayload = useCallback((userText) => ({
        problem: { _id: problem?._id, title: problem?.title, description: problem?.description, difficulty: problem?.difficulty },
        language: language || 'python',
        code: code || '',
        compilerOutput: testResults?.submitStatus
            ? `Status: ${testResults.submitStatus}, Passed: ${testResults.passed || 0}/${testResults.total || 0}`
            : '',
        failedTestCases: testResults?.results?.filter(r => !r.passed).slice(0, 3).map(r => ({
            input: r.input, expectedOutput: r.expectedOutput, actualOutput: r.actualOutput,
        })) || [],
        message: userText,
    }), [problem, language, code, testResults]);

    const sendMessage = useCallback(async (userText, isRetry = false) => {
        if (!userText.trim() || loading) return;
        if (!problem) { setError('Please select a problem first.'); return; }

        const userMsg = { role: 'user', content: userText.trim(), timestamp: Date.now() };
        if (!isRetry) setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);
        setError('');

        const payload = buildPayload(userText.trim());
        setLastPayload({ text: userText.trim(), payload });

        try {
            const res = await aiCodingHelp(payload);

            if (res.success && res.response) {
                // Backend Gemini worked
                setMessages(prev => [...prev, {
                    role: 'assistant', content: res.response,
                    timestamp: Date.now(), model: res.model,
                }]);
            } else if (res.backendUnavailable && res.prompt) {
                // Backend unavailable → call Gemini directly from browser
                const text = await callGeminiFrontend(res.prompt);
                setMessages(prev => [...prev, {
                    role: 'assistant', content: text,
                    timestamp: Date.now(), model: `${GEMINI_MODEL} (direct)`,
                }]);
            } else {
                throw new Error(res.msg || 'No response from AI');
            }
        } catch (err) {
            setError(err.message || 'AI service unavailable. Please try again.');
        } finally {
            setLoading(false);
            setRetrying(false);
        }
    }, [messages, loading, problem, buildPayload]); // eslint-disable-line

    const handleRetry = () => {
        if (!lastPayload) return;
        setRetrying(true);
        setError('');
        sendMessage(lastPayload.text, true);
    };

    const clearChat = () => {
        if (!problem?._id) return;
        sessionStorage.removeItem(`ai_chat_${problem._id}`);
        setMessages([{
            role: 'assistant',
            content: `Chat cleared! Ready to help with **${problem.title}**. What would you like?`,
            timestamp: Date.now()
        }]);
        setError('');
    };

    // ── Theme ──
    const bg = isDark ? '#0f172a' : '#ffffff';
    const headerBg = isDark ? '#1e293b' : '#f8fafc';
    const border = isDark ? '#334155' : '#e2e8f0';
    const textColor = isDark ? '#e2e8f0' : '#1e293b';
    const textMuted = isDark ? '#94a3b8' : '#64748b';
    const inputBg = isDark ? '#1e293b' : '#f1f5f9';
    const inputBorder = isDark ? '#334155' : '#cbd5e1';
    const aiBubble = isDark ? '#1e293b' : '#f1f5f9';
    const aiBubbleBorder = isDark ? '#334155' : '#e2e8f0';

    if (!isOpen) return null;

    return (
        <div style={{
            width: 360, minWidth: 300, maxWidth: 420,
            borderLeft: `1px solid ${border}`,
            display: 'flex', flexDirection: 'column',
            background: bg, flexShrink: 0,
            transition: 'background 0.2s',
        }}>
            {/* ── Header ── */}
            <div style={{ padding: '11px 14px', borderBottom: `1px solid ${border}`, display: 'flex', alignItems: 'center', gap: 10, background: headerBg, flexShrink: 0 }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Bot size={17} color="#fff" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: textColor }}>AI Coding Mentor</div>
                    <div style={{ fontSize: 11, color: loading ? '#818CF8' : '#22c55e' }}>
                        {loading ? '● Thinking...' : '● Ready'}
                    </div>
                </div>
                <button onClick={clearChat} title="Clear chat" style={{ background: 'none', border: 'none', cursor: 'pointer', color: textMuted, padding: 4, borderRadius: 5, display: 'flex' }}>
                    <Trash2 size={14} />
                </button>
                <button onClick={onClose} title="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: textMuted, padding: 4, borderRadius: 5, display: 'flex' }}>
                    <X size={16} />
                </button>
            </div>

            {/* ── Quick Actions ── */}
            {problem && (
                <div style={{ padding: '7px 8px', borderBottom: `1px solid ${border}`, display: 'flex', gap: 4, flexWrap: 'wrap', background: isDark ? '#16213e' : '#fafafa', flexShrink: 0 }}>
                    {QUICK_ACTIONS.map(action => {
                        const Icon = action.icon;
                        return (
                            <button key={action.id} onClick={() => sendMessage(action.prompt)} disabled={loading}
                                title={action.label}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: 3,
                                    padding: '4px 8px', borderRadius: 6,
                                    border: `1px solid ${action.color}35`,
                                    background: `${action.color}12`, color: action.color,
                                    fontSize: 10.5, fontWeight: 600,
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    fontFamily: 'inherit', opacity: loading ? 0.5 : 1,
                                    transition: 'all 0.15s',
                                }}
                                onMouseEnter={e => !loading && (e.currentTarget.style.background = `${action.color}22`)}
                                onMouseLeave={e => (e.currentTarget.style.background = `${action.color}12`)}>
                                <Icon size={10} />
                                {action.label}
                            </button>
                        );
                    })}
                </div>
            )}

            {/* ── Messages ── */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {!problem && (
                    <div style={{ textAlign: 'center', padding: '40px 16px', color: textMuted }}>
                        <Bot size={40} color={border} style={{ marginBottom: 10 }} />
                        <div style={{ fontSize: 13, fontWeight: 600, color: textColor, marginBottom: 4 }}>Select a problem</div>
                        <div style={{ fontSize: 12 }}>Open a coding problem to start chatting</div>
                    </div>
                )}

                {messages.map((msg, i) => (
                    <MessageBubble key={i} msg={msg} isDark={isDark} textColor={textColor} textMuted={textMuted} aiBubble={aiBubble} aiBubbleBorder={aiBubbleBorder} />
                ))}

                {loading && (retrying
                    ? <MessageSkeleton isDark={isDark} />
                    : <TypingDots isDark={isDark} />
                )}

                {error && (
                    <div style={{ padding: '10px 12px', background: isDark ? '#450a0a' : '#fff5f5', border: '1px solid #ef4444', borderRadius: 10, fontSize: 12 }}>
                        <div style={{ color: '#f87171', marginBottom: 6 }}>{error}</div>
                        {lastPayload && (
                            <button onClick={handleRetry} disabled={loading}
                                style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                                <RefreshCw size={11} /> Retry
                            </button>
                        )}
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* ── Input ── */}
            <div style={{ padding: '10px 12px', borderTop: `1px solid ${border}`, background: headerBg, flexShrink: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                    <textarea
                        ref={inputRef}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
                        }}
                        placeholder={problem ? 'Ask for a hint, debug help, review...' : 'Select a problem first'}
                        disabled={!problem || loading}
                        rows={2}
                        style={{
                            flex: 1, padding: '8px 11px', background: inputBg,
                            border: `1px solid ${inputBorder}`, borderRadius: 10,
                            color: textColor, fontSize: 13, fontFamily: 'inherit',
                            resize: 'none', outline: 'none', lineHeight: 1.5,
                            transition: 'border-color 0.2s',
                        }}
                        onFocus={e => e.target.style.borderColor = '#4f46e5'}
                        onBlur={e => e.target.style.borderColor = inputBorder}
                    />
                    <button
                        onClick={() => sendMessage(input)}
                        disabled={!input.trim() || !problem || loading}
                        style={{
                            width: 36, height: 36, borderRadius: 10, border: 'none',
                            background: !input.trim() || !problem || loading ? (isDark ? '#334155' : '#e2e8f0') : '#4f46e5',
                            color: '#fff', cursor: !input.trim() || !problem || loading ? 'not-allowed' : 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            transition: 'background 0.2s', flexShrink: 0,
                        }}>
                        <Send size={15} />
                    </button>
                </div>
                <div style={{ fontSize: 10, color: textMuted, marginTop: 4, textAlign: 'center' }}>
                    Enter to send &bull; Shift+Enter for new line
                </div>
            </div>

            <style>{`
        @keyframes aiBounce {
          0%,100% { transform:translateY(0); opacity:0.4; }
          50%      { transform:translateY(-4px); opacity:1; }
        }
        @keyframes shimmer {
          0%   { opacity:0.4; }
          50%  { opacity:0.8; }
          100% { opacity:0.4; }
        }
      `}</style>
        </div>
    );
}

// ─── Single message bubble ────────────────────────────────────────────────────
function MessageBubble({ msg, isDark, textColor, textMuted, aiBubble, aiBubbleBorder }) {
    const [copied, setCopied] = useState(false);
    const isUser = msg.role === 'user';

    const copyFull = () => {
        navigator.clipboard.writeText(msg.content).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <div style={{ display: 'flex', flexDirection: isUser ? 'row-reverse' : 'row', gap: 8, alignItems: 'flex-start' }}>
            {/* Avatar */}
            <div style={{
                width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                background: isUser
                    ? 'linear-gradient(135deg,#6366f1,#8b5cf6)'
                    : 'linear-gradient(135deg,#1e293b,#0f172a)',
                border: `1px solid ${isUser ? 'transparent' : '#4f46e5'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
                {isUser
                    ? <span style={{ fontSize: 10, fontWeight: 700, color: '#fff' }}>U</span>
                    : <Bot size={13} color="#818CF8" />
                }
            </div>

            {/* Bubble */}
            <div style={{
                maxWidth: '83%', position: 'relative',
                padding: '9px 12px',
                borderRadius: isUser ? '14px 4px 14px 14px' : '4px 14px 14px 14px',
                background: isUser ? 'linear-gradient(135deg,#4f46e5,#6366f1)' : aiBubble,
                border: isUser ? 'none' : `1px solid ${aiBubbleBorder}`,
                color: isUser ? '#fff' : textColor,
                fontSize: 13, lineHeight: 1.55,
                boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            }}>
                {isUser
                    ? <span style={{ fontSize: 13 }}>{msg.content}</span>
                    : <div style={{ fontSize: 12.5 }}>{renderMarkdown(msg.content, isDark)}</div>
                }
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
                    <span style={{ fontSize: 10, color: isUser ? 'rgba(255,255,255,0.55)' : textMuted }}>
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {msg.model && <span style={{ marginLeft: 4, opacity: 0.6 }}>· {msg.model.split('/').pop()}</span>}
                    </span>
                    {!isUser && (
                        <button onClick={copyFull} title="Copy response"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: textMuted, padding: '1px 3px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 3, fontSize: 10 }}>
                            {copied ? <Check size={10} color="#4ade80" /> : <Copy size={10} />}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
