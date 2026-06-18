import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Bot, Send, Plus, Trash2, Copy, Check, RefreshCw,
    Search, MessageSquare, Sparkles,
    BookOpen, Code2, Brain, TrendingUp, FileText, Target, X, Menu as MenuIcon
} from 'lucide-react';
import { edBotSendMessage, edBotGetSessions, edBotGetSession, edBotDeleteSession, edBotDeleteAll } from '../api';
import { useTheme } from '../context/ThemeContext';

// ─── Theme palettes ───────────────────────────────────────────────────────────
const THEMES = {
    light: {
        bg: '#f8fafc', surface: '#ffffff', sidebar: '#fafafa', sidebarBorder: '#e2e8f0',
        topbar: '#ffffff', topbarBorder: '#e2e8f0', inputArea: '#ffffff',
        inputBg: '#f8fafc', inputBorder: '#e2e8f0',
        text: '#1e293b', textMuted: '#64748b', textDim: '#94a3b8',
        msgAiBg: '#ffffff', msgAiBorder: '#e2e8f0', msgAiShadow: '0 2px 12px rgba(0,0,0,0.07)',
        codeBg: '#0f172a', codeBar: '#1e293b', codeText: '#e2e8f0',
        inlineCodeBg: '#f1f5f9', inlineCodeText: '#7c3aed',
        sessionHover: 'rgba(0,0,0,0.04)', sessionActiveBg: 'rgba(124,58,237,0.12)',
        sessionBorder: 'rgba(124,58,237,0.22)', sessionText: '#374151',
        hrColor: '#e2e8f0', errorBg: '#fff5f5', errorBorder: '#fecaca', errorText: '#dc2626',
        searchBg: '#ffffff', searchBorder: '#e2e8f0',
        clearBtn: '#fff5f5', clearBtnBorder: '#fee2e2', clearBtnText: '#ef4444',
        sendDisabledBg: '#e2e8f0', sendDisabledTxt: '#94a3b8',
        welcomeSubtext: '#64748b', tagBg: '#f0fdf4', tagBorder: '#bbf7d0', tagText: '#22c55e',
    },
    dark: {
        bg: '#0b1120', surface: '#111827', sidebar: '#0d1526', sidebarBorder: '#1e293b',
        topbar: '#111827', topbarBorder: '#1e293b', inputArea: '#111827',
        inputBg: '#1e293b', inputBorder: '#334155',
        text: '#f1f5f9', textMuted: '#94a3b8', textDim: '#475569',
        msgAiBg: '#1e293b', msgAiBorder: '#334155', msgAiShadow: '0 2px 12px rgba(0,0,0,0.4)',
        codeBg: '#020617', codeBar: '#0f172a', codeText: '#e2e8f0',
        inlineCodeBg: '#1e293b', inlineCodeText: '#a78bfa',
        sessionHover: 'rgba(255,255,255,0.05)', sessionActiveBg: 'rgba(124,58,237,0.2)',
        sessionBorder: 'rgba(124,58,237,0.4)', sessionText: '#cbd5e1',
        hrColor: '#1e293b', errorBg: '#1a0505', errorBorder: '#7f1d1d', errorText: '#f87171',
        searchBg: '#1e293b', searchBorder: '#334155',
        clearBtn: '#1a0505', clearBtnBorder: '#7f1d1d', clearBtnText: '#f87171',
        sendDisabledBg: '#1e293b', sendDisabledTxt: '#475569',
        welcomeSubtext: '#94a3b8', tagBg: '#0f2318', tagBorder: '#14532d', tagText: '#4ade80',
    },
};

const SUGGESTIONS = [
    { icon: BookOpen, cL: '#6366F1', bL: '#EEF2FF', cD: '#818CF8', bD: 'rgba(99,102,241,0.15)', label: 'Explain a Concept', prompt: 'Explain Java Collections Framework with examples.' },
    { icon: Code2, cL: '#8B5CF6', bL: '#F5F3FF', cD: '#A78BFA', bD: 'rgba(139,92,246,0.15)', label: 'Coding Help', prompt: 'Help me understand Binary Search with code.' },
    { icon: Brain, cL: '#EC4899', bL: '#FDF2F8', cD: '#F472B6', bD: 'rgba(236,72,153,0.15)', label: 'Interview Prep', prompt: 'How do I prepare for Amazon SDE interviews?' },
    { icon: TrendingUp, cL: '#22C55E', bL: '#F0FDF4', cD: '#4ADE80', bD: 'rgba(34,197,94,0.15)', label: 'Career Guidance', prompt: 'What should a final year CSE student focus on for placements?' },
    { icon: FileText, cL: '#F59E0B', bL: '#FFFBEB', cD: '#FCD34D', bD: 'rgba(245,158,11,0.15)', label: 'Resume Review', prompt: 'What should I include in my fresher resume for a developer role?' },
    { icon: Target, cL: '#EF4444', bL: '#FFF5F5', cD: '#F87171', bD: 'rgba(239,68,68,0.15)', label: 'Learning Roadmap', prompt: 'Give me a 6-month DSA learning roadmap for placement prep.' },
];

// ─── Inline formatter ─────────────────────────────────────────────────────────
function inlineFmt(text, T) {
    const parts = []; let rem = text; let k = 0;
    while (rem.length > 0) {
        const b = rem.match(/\*\*(.+?)\*\*/);
        const c = rem.match(/`([^`]+)`/);
        const candidates = [b, c].filter(Boolean).sort((a, x) => a.index - x.index);
        if (!candidates.length) { parts.push(<span key={k++} style={{ color: T.text }}>{rem}</span>); break; }
        const f = candidates[0];
        if (f.index > 0) parts.push(<span key={k++} style={{ color: T.text }}>{rem.slice(0, f.index)}</span>);
        if (f === b) parts.push(<strong key={k++} style={{ fontWeight: 700, color: T.text }}>{f[1]}</strong>);
        else parts.push(<code key={k++} style={{ background: T.inlineCodeBg, padding: '1px 5px', borderRadius: 3, fontFamily: 'monospace', fontSize: '0.88em', color: T.inlineCodeText }}>{f[1]}</code>);
        rem = rem.slice(f.index + f[0].length);
    }
    return parts;
}

// ─── Code block ───────────────────────────────────────────────────────────────
function CodeSnippet({ code, lang, T }) {
    const [copied, setCopied] = useState(false);
    return (
        <div style={{ margin: '10px 0', borderRadius: 10, overflow: 'hidden', border: `1px solid ${T.codeBar}` }}>
            <div style={{ background: T.codeBar, padding: '6px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace' }}>{lang || 'code'}</span>
                <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? '#4ade80' : '#94a3b8', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
                    {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? 'Copied' : 'Copy'}
                </button>
            </div>
            <pre style={{ margin: 0, padding: '14px 16px', background: T.codeBg, color: T.codeText, fontFamily: "'Fira Code',monospace", fontSize: 13, overflowX: 'auto', lineHeight: 1.6 }}>{code}</pre>
        </div>
    );
}

// ─── Markdown renderer ────────────────────────────────────────────────────────
function MsgMarkdown({ text, T }) {
    if (!text) return null;
    const lines = text.split('\n');
    const els = []; let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (line.startsWith('```')) {
            const lang = line.slice(3).trim(); const code = []; i++;
            while (i < lines.length && !lines[i].startsWith('```')) { code.push(lines[i]); i++; }
            els.push(<CodeSnippet key={i} code={code.join('\n')} lang={lang} T={T} />);
            i++; continue;
        }
        if (line.match(/^#{1,3} /)) {
            const lvl = line.match(/^#+/)[0].length;
            const sz = lvl === 1 ? 16 : lvl === 2 ? 14.5 : 13.5;
            els.push(<div key={i} style={{ fontWeight: 700, fontSize: sz, marginTop: 14, marginBottom: 4, color: T.text }}>{line.replace(/^#+\s/, '')}</div>);
            i++; continue;
        }
        if (line.match(/^[-*]\s/)) {
            const items = [];
            while (i < lines.length && lines[i].match(/^[-*]\s/)) { items.push(<li key={i} style={{ marginBottom: 4, color: T.text }}>{inlineFmt(lines[i].slice(2), T)}</li>); i++; }
            els.push(<ul key={`ul${i}`} style={{ paddingLeft: 20, margin: '6px 0', fontSize: 14 }}>{items}</ul>); continue;
        }
        if (line.match(/^\d+\.\s/)) {
            const items = [];
            while (i < lines.length && lines[i].match(/^\d+\.\s/)) { items.push(<li key={i} style={{ marginBottom: 4, color: T.text }}>{inlineFmt(lines[i].replace(/^\d+\.\s/, ''), T)}</li>); i++; }
            els.push(<ol key={`ol${i}`} style={{ paddingLeft: 20, margin: '6px 0', fontSize: 14 }}>{items}</ol>); continue;
        }
        if (line.startsWith('---')) { els.push(<hr key={i} style={{ border: 'none', borderTop: `1px solid ${T.hrColor}`, margin: '10px 0' }} />); i++; continue; }
        if (line.trim() === '') { els.push(<div key={i} style={{ height: 6 }} />); i++; continue; }
        els.push(<div key={i} style={{ lineHeight: 1.7, marginBottom: 2, fontSize: 14, color: T.text }}>{inlineFmt(line, T)}</div>);
        i++;
    }
    return <>{els}</>;
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function MsgBubble({ msg, isLast, onRegenerate, T }) {
    const [copied, setCopied] = useState(false);
    const isUser = msg.role === 'user';
    return (
        <div style={{ display: 'flex', gap: 12, padding: '6px 0', alignItems: 'flex-start', flexDirection: isUser ? 'row-reverse' : 'row' }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isUser ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'linear-gradient(135deg,#7c3aed,#6366f1)', boxShadow: '0 2px 8px rgba(99,102,241,0.3)' }}>
                {isUser ? <span style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>U</span> : <Bot size={16} color="#fff" />}
            </div>
            <div style={{ maxWidth: '78%', flex: isUser ? '0 1 auto' : 1 }}>
                <div style={{ padding: isUser ? '10px 16px' : '14px 18px', borderRadius: isUser ? '18px 4px 18px 18px' : '4px 18px 18px 18px', background: isUser ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : T.msgAiBg, color: isUser ? '#fff' : T.text, boxShadow: isUser ? '0 4px 16px rgba(124,58,237,0.25)' : T.msgAiShadow, border: isUser ? 'none' : `1px solid ${T.msgAiBorder}`, lineHeight: 1.6 }}>
                    {isUser ? <span style={{ fontSize: 14 }}>{msg.message}</span> : <MsgMarkdown text={msg.message} T={T} />}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5, paddingLeft: isUser ? 0 : 4, justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
                    <span style={{ fontSize: 10.5, color: T.textDim }}>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {!isUser && (
                        <>
                            <button onClick={() => { navigator.clipboard.writeText(msg.message); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? '#22c55e' : T.textDim, display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, padding: '2px 5px', borderRadius: 4 }}>
                                {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? 'Copied' : 'Copy'}
                            </button>
                            {isLast && onRegenerate && (
                                <button onClick={onRegenerate} style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.textDim, display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, padding: '2px 5px', borderRadius: 4 }}>
                                    <RefreshCw size={11} /> Regenerate
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── Typing dots ──────────────────────────────────────────────────────────────
function TypingDots({ T }) {
    return (
        <div style={{ display: 'flex', gap: 12, padding: '6px 0', alignItems: 'flex-start' }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg,#7c3aed,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Bot size={16} color="#fff" />
            </div>
            <div style={{ padding: '14px 18px', background: T.msgAiBg, borderRadius: '4px 18px 18px 18px', border: `1px solid ${T.msgAiBorder}` }}>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    {[0, 1, 2].map(i => <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: '#7c3aed', animation: `edBotBounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />)}
                </div>
            </div>
        </div>
    );
}

// ─── Session item ─────────────────────────────────────────────────────────────
function SessionItem({ session, active, onSelect, onDelete, T }) {
    const [hover, setHover] = useState(false);
    return (
        <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
            onClick={() => onSelect(session.sessionId)}
            style={{ padding: '10px 12px', borderRadius: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 3, background: active ? T.sessionActiveBg : hover ? T.sessionHover : 'transparent', border: active ? `1px solid ${T.sessionBorder}` : '1px solid transparent', transition: 'all 0.15s' }}>
            <MessageSquare size={14} color={active ? '#7c3aed' : T.textDim} style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: active ? 600 : 400, color: active ? '#7c3aed' : T.sessionText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{session.title}</div>
                <div style={{ fontSize: 11, color: T.textDim, marginTop: 1 }}>{session.messageCount} msg &bull; {new Date(session.updatedAt).toLocaleDateString()}</div>
            </div>
            {hover && (
                <button onClick={e => { e.stopPropagation(); onDelete(session.sessionId); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: 3, borderRadius: 4, display: 'flex', flexShrink: 0 }}>
                    <Trash2 size={13} />
                </button>
            )}
        </div>
    );
}

// ─── Welcome screen ───────────────────────────────────────────────────────────
function WelcomeScreen({ onSuggestion, isDark, T }) {
    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', textAlign: 'center' }}>
            <div style={{ width: 72, height: 72, borderRadius: 20, background: 'linear-gradient(135deg,#7c3aed,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20, boxShadow: '0 8px 32px rgba(124,58,237,0.35)' }}>
                <Bot size={36} color="#fff" />
            </div>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: T.text, marginBottom: 8, letterSpacing: -0.5 }}>Hi, I'm Ed Bot</h2>
            <p style={{ fontSize: 15, color: T.textMuted, marginBottom: 36, maxWidth: 420, lineHeight: 1.6 }}>
                Your AI Learning Assistant. Ask me anything about coding, DSA, placements, career guidance, or any topic you're learning.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 12, width: '100%', maxWidth: 640 }}>
                {SUGGESTIONS.map((s, i) => {
                    const Icon = s.icon;
                    const color = isDark ? s.cD : s.cL;
                    const bg = isDark ? s.bD : s.bL;
                    return (
                        <button key={i} onClick={() => onSuggestion(s.prompt)}
                            style={{ padding: '16px 18px', borderRadius: 14, border: `1.5px solid ${color}30`, background: bg, cursor: 'pointer', textAlign: 'left', transition: 'all 0.2s', fontFamily: 'inherit', boxShadow: isDark ? 'none' : '0 2px 8px rgba(0,0,0,0.04)' }}
                            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = `0 8px 24px ${color}30`; }}
                            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = isDark ? 'none' : '0 2px 8px rgba(0,0,0,0.04)'; }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                                <Icon size={18} color={color} />
                                <span style={{ fontSize: 12, fontWeight: 700, color }}>{s.label}</span>
                            </div>
                            <div style={{ fontSize: 12, color: T.textMuted, lineHeight: 1.5 }}>{s.prompt.slice(0, 55)}...</div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

// ─── Main EdBot component ─────────────────────────────────────────────────────
export default function EdBot({ user }) {
    const { isDark } = useTheme();
    const T = isDark ? THEMES.dark : THEMES.light;

    const [sessions, setSessions] = useState([]);
    const [activeSessionId, setActiveSessionId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileSidebar, setMobileSidebar] = useState(false);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const lastUserMsg = useRef('');

    useEffect(() => { loadSessions(); }, []);
    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

    const loadSessions = async () => {
        try { const d = await edBotGetSessions(); setSessions(d.sessions || []); } catch { }
    };

    const loadSession = async (sessionId) => {
        setActiveSessionId(sessionId); setError('');
        try { const d = await edBotGetSession(sessionId); setMessages(d.messages || []); } catch { setMessages([]); }
        setMobileSidebar(false);
    };

    const startNewChat = () => {
        setActiveSessionId(null); setMessages([]); setInput(''); setError('');
        setMobileSidebar(false);
        setTimeout(() => inputRef.current?.focus(), 100);
    };

    const sendMessage = useCallback(async (text, isRetry = false) => {
        const msg = (text || input).trim();
        if (!msg || loading) return;
        if (!isRetry) setMessages(prev => [...prev, { role: 'user', message: msg, timestamp: new Date().toISOString() }]);
        lastUserMsg.current = msg;
        setInput(''); setLoading(true); setError('');
        try {
            const res = await edBotSendMessage(msg, activeSessionId);
            if (res.success) {
                setActiveSessionId(res.sessionId);
                setMessages(prev => [...prev, { role: 'assistant', message: res.response, timestamp: new Date().toISOString() }]);
                loadSessions();
            } else {
                setError(res.msg || 'Something went wrong.');
            }
        } catch { setError('Network error. Please check your connection.'); }
        finally { setLoading(false); }
    }, [input, loading, activeSessionId]); // eslint-disable-line

    const handleRegenerate = () => {
        if (!lastUserMsg.current) return;
        setMessages(prev => prev.slice(0, -1));
        sendMessage(lastUserMsg.current, true);
    };

    const handleDeleteSession = async (sid) => {
        await edBotDeleteSession(sid);
        if (activeSessionId === sid) startNewChat();
        loadSessions();
    };

    const filtered = sessions.filter(s =>
        s.title.toLowerCase().includes(search.toLowerCase()) ||
        s.lastMessage.toLowerCase().includes(search.toLowerCase())
    );

    // ── Sidebar JSX ──
    const SidebarContent = (
        <div style={{ width: 260, height: '100%', borderRight: `1px solid ${T.sidebarBorder}`, display: 'flex', flexDirection: 'column', background: T.sidebar, flexShrink: 0 }}>
            <div style={{ padding: '14px 12px 10px' }}>
                <button onClick={startNewChat} style={{ width: '100%', padding: '10px 14px', borderRadius: 12, background: 'linear-gradient(135deg,#7c3aed,#6366f1)', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', boxShadow: '0 4px 14px rgba(124,58,237,0.35)', transition: 'all 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}>
                    <Plus size={16} /> New Chat
                </button>
            </div>
            <div style={{ padding: '0 12px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: T.searchBg, border: `1px solid ${T.searchBorder}`, borderRadius: 10, padding: '7px 12px' }}>
                    <Search size={13} color={T.textDim} />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search chats..."
                        style={{ border: 'none', outline: 'none', fontSize: 12, flex: 1, background: 'transparent', color: T.text, fontFamily: 'inherit' }} />
                </div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px' }}>
                {filtered.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px 16px', color: T.textDim }}>
                        <MessageSquare size={28} color={T.sidebarBorder} style={{ marginBottom: 8 }} />
                        <div style={{ fontSize: 12 }}>No conversations yet</div>
                    </div>
                ) : filtered.map(s => (
                    <SessionItem key={s.sessionId} session={s} active={s.sessionId === activeSessionId}
                        onSelect={loadSession} onDelete={handleDeleteSession} T={T} />
                ))}
            </div>
            {sessions.length > 0 && (
                <div style={{ padding: '10px 12px', borderTop: `1px solid ${T.sidebarBorder}` }}>
                    <button onClick={async () => { if (window.confirm('Clear all chat history?')) { await edBotDeleteAll(); setSessions([]); startNewChat(); } }}
                        style={{ width: '100%', padding: '7px', borderRadius: 8, border: `1px solid ${T.clearBtnBorder}`, background: T.clearBtn, color: T.clearBtnText, cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <Trash2 size={12} /> Clear All History
                    </button>
                </div>
            )}
        </div>
    );

    return (
        <div style={{ display: 'flex', height: '100%', background: T.bg, fontFamily: "'Inter',sans-serif", position: 'relative', overflow: 'hidden' }}>
            <style>{`
        @keyframes edBotBounce { 0%,100%{transform:translateY(0);opacity:0.4} 50%{transform:translateY(-5px);opacity:1} }
        @keyframes edBotFadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .edbot-msg { animation: edBotFadeIn 0.25s ease; }
      `}</style>

            {/* Desktop sidebar */}
            {sidebarOpen && (
                <div style={{ display: 'flex', height: '100%' }}>{SidebarContent}</div>
            )}

            {/* Mobile overlay */}
            {mobileSidebar && (
                <div style={{ position: 'absolute', inset: 0, zIndex: 100, display: 'flex' }}>
                    <div onClick={() => setMobileSidebar(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} />
                    <div style={{ position: 'relative', zIndex: 1, height: '100%' }}>{SidebarContent}</div>
                    <button onClick={() => setMobileSidebar(false)} style={{ position: 'absolute', top: 12, right: 12, background: T.surface, border: `1px solid ${T.topbarBorder}`, borderRadius: 8, padding: 8, cursor: 'pointer', zIndex: 2, color: T.text }}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Main area */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: T.bg }}>

                {/* Top bar */}
                <div style={{ padding: '0 20px', height: 52, display: 'flex', alignItems: 'center', gap: 12, borderBottom: `1px solid ${T.topbarBorder}`, background: T.topbar, flexShrink: 0 }}>
                    <button onClick={() => { setSidebarOpen(o => !o); setMobileSidebar(o => !o); }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.textMuted, display: 'flex', padding: 6, borderRadius: 8 }}>
                        <MenuIcon size={18} />
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 28, height: 28, borderRadius: 8, background: 'linear-gradient(135deg,#7c3aed,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Bot size={15} color="#fff" />
                        </div>
                        <span style={{ fontWeight: 700, fontSize: 15, color: T.text }}>Ed Bot</span>
                        <span style={{ fontSize: 11, color: T.tagText, fontWeight: 600, background: T.tagBg, padding: '2px 8px', borderRadius: 10, border: `1px solid ${T.tagBorder}` }}>● Online</span>
                    </div>
                    <div style={{ flex: 1 }} />
                    <Sparkles size={16} color="#7c3aed" />
                </div>

                {/* Messages */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', background: T.bg }}>
                    {messages.length === 0 ? (
                        <WelcomeScreen onSuggestion={p => { setInput(p); setTimeout(() => inputRef.current?.focus(), 50); }} isDark={isDark} T={T} />
                    ) : (
                        <div style={{ maxWidth: 760, margin: '0 auto' }}>
                            {messages.map((msg, i) => (
                                <div key={i} className="edbot-msg">
                                    <MsgBubble msg={msg} isLast={i === messages.length - 1 && msg.role === 'assistant'} onRegenerate={handleRegenerate} T={T} />
                                </div>
                            ))}
                            {loading && <TypingDots T={T} />}
                            {error && (
                                <div style={{ margin: '10px 0', padding: '12px 16px', background: T.errorBg, border: `1px solid ${T.errorBorder}`, borderRadius: 12, fontSize: 13, color: T.errorText, display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <span style={{ flex: 1 }}>{error}</span>
                                    <button onClick={() => sendMessage(lastUserMsg.current, true)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.errorText, display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontFamily: 'inherit' }}>
                                        <RefreshCw size={12} /> Retry
                                    </button>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                {/* Input */}
                <div style={{ padding: '14px 24px 20px', background: T.inputArea, borderTop: `1px solid ${T.topbarBorder}`, flexShrink: 0 }}>
                    <div style={{ maxWidth: 760, margin: '0 auto' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, background: T.inputBg, border: `2px solid ${T.inputBorder}`, borderRadius: 16, padding: '10px 14px', transition: 'border-color 0.2s', boxShadow: isDark ? 'none' : '0 2px 12px rgba(0,0,0,0.06)' }}
                            onFocusCapture={e => e.currentTarget.style.borderColor = '#7c3aed'}
                            onBlurCapture={e => e.currentTarget.style.borderColor = T.inputBorder}>
                            <textarea ref={inputRef} value={input}
                                onChange={e => setInput(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                                placeholder="Ask Ed Bot anything... (Enter to send, Shift+Enter for new line)"
                                disabled={loading} rows={1}
                                style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', resize: 'none', fontSize: 14, fontFamily: 'inherit', color: T.text, lineHeight: 1.6, maxHeight: 140, overflowY: 'auto' }}
                                onInput={e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px'; }}
                            />
                            <button onClick={() => sendMessage()} disabled={!input.trim() || loading}
                                style={{ width: 38, height: 38, borderRadius: 10, border: 'none', flexShrink: 0, background: !input.trim() || loading ? T.sendDisabledBg : 'linear-gradient(135deg,#7c3aed,#6366f1)', color: !input.trim() || loading ? T.sendDisabledTxt : '#fff', cursor: !input.trim() || loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', boxShadow: !input.trim() || loading ? 'none' : '0 4px 12px rgba(124,58,237,0.4)' }}>
                                <Send size={16} />
                            </button>
                        </div>
                        <div style={{ textAlign: 'center', fontSize: 11, color: T.textDim, marginTop: 8 }}>
                            Ed Bot can make mistakes. Verify important information.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
