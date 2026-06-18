import React, { useState, useEffect, useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import { getStudentTests, getCompletedTests, getTest, startTest, submitTest, trackTabSwitch, runCode } from '../api';

const STARTER = {
    python: '# Write your solution\n',
    javascript: '// Write your solution\n',
    java: 'public class Main {\n    public static void main(String[] args) {\n    }\n}\n',
    cpp: '#include<bits/stdc++.h>\nusing namespace std;\nint main(){\n    return 0;\n}\n',
};

// ─── ExamView state lives here so it survives parent re-renders ───────────────
// examPhase: null | 'instructions' | 'exam' | 'result'
export default function StudentTests({ onBack }) {
    const [tests, setTests] = useState([]);
    const [completed, setCompleted] = useState([]);
    const [activeTab, setActiveTab] = useState('available');
    const [examPhase, setExamPhase] = useState(null);
    const [activeTest, setActiveTest] = useState(null);
    const [result, setResult] = useState(null);
    const [pageLoading, setPageLoading] = useState(false);
    const [starting, setStarting] = useState(false);
    const [startError, setStartError] = useState('');
    const [toast, setToast] = useState(null);

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    useEffect(() => {
        getStudentTests().then(d => setTests(Array.isArray(d) ? d : []));
        getCompletedTests().then(d => setCompleted(Array.isArray(d) ? d : []));
    }, []);

    const handleOpenTest = async (test) => {
        setPageLoading(true);
        try {
            const full = await getTest(test._id);
            setActiveTest(full);
            setExamPhase('instructions');
        } catch {
            showToast('Failed to load test. Please try again.', 'error');
        } finally {
            setPageLoading(false);
        }
    };

    const handleStartTest = async () => {
        if (starting || !activeTest) return;
        setStarting(true);
        setStartError('');
        try {
            const res = await startTest(activeTest._id);
            if (res._httpStatus && res._httpStatus >= 400) {
                setStartError(res.msg || 'Cannot start test. Please try again.');
            } else {
                setExamPhase('exam');
            }
        } catch (err) {
            setStartError('Network error. Please check your connection.');
        } finally {
            setStarting(false);
        }
    };

    const handleSubmitTest = async (data) => {
        const res = await submitTest(activeTest._id, data);
        setResult(res);
        setExamPhase('result');
        getCompletedTests().then(d => setCompleted(Array.isArray(d) ? d : []));
    };

    const handleViewResult = async (testId) => {
        setPageLoading(true);
        try {
            const [full, sub] = await Promise.all([
                getTest(testId),
                import('../api').then(m => m.getTestResult(testId)),
            ]);
            setActiveTest(full);
            setResult(sub);
            setExamPhase('result');
        } catch {
            showToast('Failed to load result.', 'error');
        } finally {
            setPageLoading(false);
        }
    };

    const handleBackFromInstructions = () => {
        setExamPhase(null);
        setStartError('');
        setActiveTest(null);
    };

    const handleBackFromResult = () => {
        setExamPhase(null);
        setResult(null);
        setActiveTest(null);
    };

    // ── Render exam flow ──
    if (pageLoading && examPhase === null) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
                <div style={{ width: 36, height: 36, border: '3px solid #E2E8F0', borderTop: '3px solid #4F46E5', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>Loading test...</div>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    if (examPhase === 'instructions' && activeTest) {
        return (
            <TestInstructions
                test={activeTest}
                onStart={handleStartTest}
                onBack={handleBackFromInstructions}
                starting={starting}
                startError={startError}
            />
        );
    }

    if (examPhase === 'exam' && activeTest) {
        return (
            <ExamInterface
                test={activeTest}
                onSubmit={handleSubmitTest}
                showToast={showToast}
            />
        );
    }

    if (examPhase === 'result' && activeTest) {
        return (
            <TestResult
                test={activeTest}
                result={result}
                onBack={handleBackFromResult}
            />
        );
    }

    // ── Test list ──
    const now = new Date();
    const upcoming = tests.filter(t => new Date(t.startTime) > now);
    const active = tests.filter(t => new Date(t.startTime) <= now && new Date(t.endTime) >= now);

    return (
        <div className="lms-page">
            {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
            <div style={{ marginBottom: 24 }}>
                <div className="page-title">Tests &amp; Assessments</div>
                <div className="page-sub">Online examinations and assessments</div>
            </div>

            <div className="tabs" style={{ marginBottom: 20 }}>
                {[
                    ['available', `Active (${active.length})`],
                    ['upcoming', `Upcoming (${upcoming.length})`],
                    ['completed', `Completed (${completed.length})`],
                ].map(([id, label]) => (
                    <button key={id} className={`tab-btn ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
                        {label}
                    </button>
                ))}
            </div>

            {activeTab === 'available' && (
                active.length === 0
                    ? <div className="empty-state"><p>No active tests right now.</p></div>
                    : <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {active.map(t => <TestCard key={t._id} test={t} status="active" onStart={() => handleOpenTest(t)} />)}
                    </div>
            )}

            {activeTab === 'upcoming' && (
                upcoming.length === 0
                    ? <div className="empty-state"><p>No upcoming tests.</p></div>
                    : <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {upcoming.map(t => <TestCard key={t._id} test={t} status="upcoming" />)}
                    </div>
            )}

            {activeTab === 'completed' && (
                completed.length === 0
                    ? <div className="empty-state"><p>No completed tests yet.</p></div>
                    : <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {completed.map(s => (
                            <div key={s._id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{s.testId?.title}</div>
                                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                        {s.testId?.testType} &bull; {s.testId?.duration}min &bull; Submitted {new Date(s.submittedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>{s.totalScore}/{s.totalMarks}</div>
                                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.percentage}%</div>
                                </div>
                                <span style={{ padding: '4px 14px', borderRadius: 8, fontSize: 13, fontWeight: 700, background: s.resultStatus === 'Pass' ? '#DCFCE7' : '#FEE2E2', color: s.resultStatus === 'Pass' ? '#166534' : '#991B1B' }}>
                                    {s.resultStatus}
                                </span>
                                <button className="btn-sm btn-outline" onClick={() => handleViewResult(s.testId?._id)}>View Result</button>
                            </div>
                        ))}
                    </div>
            )}
        </div>
    );
}

// ─── TestCard ─────────────────────────────────────────────────────────────────
function TestCard({ test, status, onStart }) {
    const [countdown, setCountdown] = useState('');

    useEffect(() => {
        if (status !== 'upcoming') return;
        const iv = setInterval(() => {
            const diff = new Date(test.startTime) - new Date();
            if (diff <= 0) { clearInterval(iv); setCountdown('Starting...'); return; }
            const h = Math.floor(diff / 3600000);
            const m = Math.floor((diff % 3600000) / 60000);
            const s = Math.floor((diff % 60000) / 1000);
            setCountdown(`${h}h ${m}m ${s}s`);
        }, 1000);
        return () => clearInterval(iv);
    }, []); // eslint-disable-line

    const totalM = (test.mcqQuestions?.reduce((s, q) => s + (q.marks || 1), 0) || 0)
        + (test.codingQuestions?.reduce((s, q) => s + (q.marks || 10), 0) || 0);

    return (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 52, height: 52, borderRadius: 12, background: status === 'active' ? '#DCFCE7' : '#EEF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
                {status === 'active' ? '▶' : '🕐'}
            </div>
            <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{test.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>{test.testType}</span>
                    <span>{test.duration} min</span>
                    <span>{totalM} marks</span>
                    <span style={{ color: status === 'active' ? '#22C55E' : '#6366F1', fontWeight: 600 }}>
                        {status === 'active' ? 'Started: ' : 'Starts: '}
                        {new Date(test.startTime).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })}
                    </span>
                    {test.passingMarks > 0 && <span>Pass: {test.passingMarks}</span>}
                </div>
            </div>
            {status === 'active'
                ? <button className="btn-primary" onClick={onStart}>Start Test →</button>
                : <div style={{ textAlign: 'center', minWidth: 90 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Starts in</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#4F46E5', fontVariantNumeric: 'tabular-nums' }}>{countdown}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                        {new Date(test.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                    </div>
                </div>
            }
        </div>
    );
}

// ─── TestInstructions ─────────────────────────────────────────────────────────
function TestInstructions({ test, onStart, onBack, starting, startError }) {
    const [agreed, setAgreed] = useState(false);
    const [agreedProctor, setAgreedProctor] = useState(false);

    const totalM = (test.mcqQuestions?.length || 0) + (test.codingQuestions?.length || 0);
    const totalMarks = (test.mcqQuestions?.reduce((s, q) => s + (q.marks || 1), 0) || 0)
        + (test.codingQuestions?.reduce((s, q) => s + (q.marks || 10), 0) || 0);
    const canStart = agreed && agreedProctor && !starting;

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div style={{ background: 'var(--card-bg)', borderRadius: 18, padding: '36px 40px', maxWidth: 620, width: '100%', boxShadow: '0 8px 32px rgba(0,0,0,0.12)' }}>

                <div style={{ textAlign: 'center', marginBottom: 24 }}>
                    <div style={{ fontSize: 48, marginBottom: 8 }}>📋</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', marginBottom: 4 }}>{test.title}</div>
                    <div style={{ fontSize: 14, color: 'var(--text-muted)' }}>{test.description}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                    {[
                        ['Type', test.testType],
                        ['Duration', `${test.duration} min`],
                        ['Questions', totalM],
                        ['Total Marks', totalMarks],
                        ['Passing', test.passingMarks || 'N/A'],
                        ['Starts At', new Date(test.startTime).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })],
                        ['Ends At', new Date(test.endTime).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })],
                    ].map(([label, val]) => (
                        <div key={label} style={{ background: 'var(--lms-input-bg)', borderRadius: 10, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                            <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                            <span style={{ fontWeight: 700, color: 'var(--text)' }}>{val}</span>
                        </div>
                    ))}
                </div>

                <div style={{ background: '#FEF3C7', border: '1px solid #F59E0B', borderRadius: 10, padding: '14px 16px', marginBottom: 16 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#92400E', marginBottom: 8 }}>Instructions</div>
                    <div style={{ fontSize: 13, color: '#78350F', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                        {test.instructions || 'Read all questions carefully.\nDo not refresh the page.\nDo not switch tabs.\nSubmit before time runs out.'}
                    </div>
                </div>

                <div style={{ background: '#FEE2E2', border: '1px solid #EF4444', borderRadius: 10, padding: '14px 16px', marginBottom: 20 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#991B1B', marginBottom: 10 }}>Proctoring &amp; Anti-Cheating Rules</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {[
                            'Webcam access is mandatory — keep your face visible at all times',
                            'Do not use mobile phones or external devices',
                            'Test will open in fullscreen mode — do not exit fullscreen',
                            'Switching tabs or windows will trigger a warning',
                            'After 5 malpractice warnings, the test will be auto-submitted',
                        ].map((rule, i) => (
                            <div key={i} style={{ fontSize: 12, color: '#7F1D1D', display: 'flex', gap: 6 }}>
                                <span>•</span>{rule}
                            </div>
                        ))}
                    </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--text)', marginBottom: 10, cursor: 'pointer' }}>
                    <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} style={{ width: 16, height: 16, marginTop: 2, flexShrink: 0 }} />
                    I have read all instructions and agree to the test terms.
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--text)', marginBottom: 16, cursor: 'pointer' }}>
                    <input type="checkbox" checked={agreedProctor} onChange={e => setAgreedProctor(e.target.checked)} style={{ width: 16, height: 16, marginTop: 2, flexShrink: 0 }} />
                    I understand the proctoring rules and consent to webcam monitoring.
                </label>

                {startError && (
                    <div style={{ padding: '10px 14px', background: '#FEE2E2', border: '1px solid #EF4444', borderRadius: 8, fontSize: 13, color: '#991B1B', marginBottom: 14, textAlign: 'center' }}>
                        {startError}
                    </div>
                )}

                <div style={{ display: 'flex', gap: 12 }}>
                    <button className="btn-secondary" onClick={onBack} style={{ flex: 1 }} disabled={starting}>
                        ← Go Back
                    </button>
                    <button
                        className="btn-primary"
                        onClick={onStart}
                        disabled={!canStart}
                        style={{ flex: 2, opacity: canStart ? 1 : 0.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                    >
                        {starting
                            ? <><span style={{ display: 'inline-block', animation: 'spin 0.8s linear infinite' }}>↻</span> Starting...</>
                            : 'I Agree & Start Test'
                        }
                    </button>
                </div>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        </div>
    );
}

// ─── ExamInterface ────────────────────────────────────────────────────────────
function ExamInterface({ test, onSubmit, showToast }) {
    const [mcqAnswers, setMcqAnswers] = useState(Array(test.mcqQuestions?.length || 0).fill(null));
    const [markedReview, setMarkedReview] = useState(new Set());
    const [currentQ, setCurrentQ] = useState(0);
    const [section, setSection] = useState(test.testType === 'Coding' ? 'coding' : 'mcq');
    const [codingAnswers, setCodingAnswers] = useState(
        test.codingQuestions?.map(q => ({ code: q.starterCode?.python || '', language: 'python', output: '', customInput: '', isError: false })) || []
    );
    const [activeCodingQ, setActiveCodingQ] = useState(0);
    const [timeLeft, setTimeLeft] = useState((test.duration || 30) * 60);
    const [malpracticeCount, setMalpracticeCount] = useState(0);
    const [warningMsg, setWarningMsg] = useState('');
    const [isRunning, setIsRunning] = useState(false);
    const [showExitModal, setShowExitModal] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [webcamStream, setWebcamStream] = useState(null);
    const [webcamError, setWebcamError] = useState(false);
    const videoRef = useRef(null);
    const submittedRef = useRef(false);
    const LIMIT = 5;
    const totalMCQ = test.mcqQuestions?.length || 0;
    const totalCoding = test.codingQuestions?.length || 0;

    const showWarning = (msg) => { setWarningMsg(msg); setTimeout(() => setWarningMsg(''), 4000); };

    const doSubmit = useCallback(async (auto = false, reason = 'manual') => {
        if (submittedRef.current) return;
        submittedRef.current = true;
        if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
        if (webcamStream) webcamStream.getTracks().forEach(t => t.stop());
        await onSubmit({
            mcqAnswers: mcqAnswers.map((sel, i) => ({ questionIndex: i, selectedOption: sel })).filter(a => a.selectedOption !== null),
            codingSubmissions: codingAnswers.map((ca, i) => ({ questionIndex: i, code: ca.code, language: ca.language })),
            isAutoSubmitted: auto,
            submissionReason: reason,
        });
    }, [mcqAnswers, codingAnswers, onSubmit, webcamStream]);

    useEffect(() => {
        document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {
            showWarning('Fullscreen permission denied.');
        });
        const onFS = () => {
            const inFS = !!document.fullscreenElement;
            setIsFullscreen(inFS);
            if (!inFS && !submittedRef.current) handleMalpractice('fullscreen', 'Fullscreen exited!');
        };
        document.addEventListener('fullscreenchange', onFS);
        return () => document.removeEventListener('fullscreenchange', onFS);
    }, []); // eslint-disable-line

    useEffect(() => {
        navigator.mediaDevices.getUserMedia({ video: true, audio: false })
            .then(stream => { setWebcamStream(stream); if (videoRef.current) videoRef.current.srcObject = stream; })
            .catch(() => { setWebcamError(true); showWarning('Webcam access denied.'); });
        return () => { if (webcamStream) webcamStream.getTracks().forEach(t => t.stop()); };
    }, []); // eslint-disable-line

    const handleMalpractice = async (type, msg) => {
        if (submittedRef.current) return;
        showWarning(msg);
        const api = await import('../api');
        const res = type === 'tab' ? await api.trackTabSwitch(test._id) : await api.logMalpractice(test._id, type);
        const count = res.malpracticeWarnings || 0;
        setMalpracticeCount(count);
        if (count >= LIMIT) { showToast(`Auto-submitting: ${LIMIT} violations!`, 'error'); doSubmit(true, type); }
    };

    useEffect(() => {
        const onBlur = () => { if (!submittedRef.current) handleMalpractice('tab', 'Tab switch detected!'); };
        window.addEventListener('blur', onBlur);
        return () => window.removeEventListener('blur', onBlur);
    }, [doSubmit]); // eslint-disable-line

    useEffect(() => {
        const noCtx = e => e.preventDefault();
        document.addEventListener('contextmenu', noCtx);
        return () => document.removeEventListener('contextmenu', noCtx);
    }, []);

    useEffect(() => {
        const iv = setInterval(() => {
            setTimeLeft(t => { if (t <= 1) { clearInterval(iv); doSubmit(true, 'auto-timer'); return 0; } return t - 1; });
        }, 1000);
        return () => clearInterval(iv);
    }, [doSubmit]);

    const mins = Math.floor(timeLeft / 60), secs = timeLeft % 60;
    const timerColor = timeLeft < 300 ? '#EF4444' : timeLeft < 600 ? '#F59E0B' : '#22C55E';

    const qStatus = (i) => {
        if (markedReview.has(i)) return '#F59E0B';
        if (mcqAnswers[i] !== null) return '#22C55E';
        if (i === currentQ) return '#4F46E5';
        return 'var(--border)';
    };

    const handleRunCode = async (qi) => {
        setIsRunning(true);
        const ca = codingAnswers[qi];
        const res = await runCode(ca.code, ca.language, ca.customInput || '');
        setCodingAnswers(prev => { const u = [...prev]; u[qi] = { ...u[qi], output: res.output || '(no output)', isError: !!res.isError }; return u; });
        setIsRunning(false);
    };

    return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0f172a', overflow: 'hidden' }}>
            {warningMsg && (
                <div style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, background: '#EF4444', color: '#fff', padding: '12px 28px', borderRadius: 10, fontWeight: 700, fontSize: 14, boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}>
                    {warningMsg} ({malpracticeCount}/{LIMIT})
                </div>
            )}
            {showExitModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
                    <div style={{ background: '#1e293b', borderRadius: 16, padding: '28px 32px', maxWidth: 400, width: '90%', textAlign: 'center' }}>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#e2e8f0', marginBottom: 8 }}>Exit Test?</div>
                        <div style={{ fontSize: 14, color: '#94a3b8', marginBottom: 24 }}>Your current answers will be submitted.</div>
                        <div style={{ display: 'flex', gap: 12 }}>
                            <button onClick={() => setShowExitModal(false)} style={{ flex: 1, padding: 10, background: '#334155', color: '#e2e8f0', border: 'none', borderRadius: 8, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                            <button onClick={() => doSubmit(false, 'exited')} style={{ flex: 1, padding: 10, background: '#EF4444', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Exit & Submit</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Top bar */}
            <div style={{ background: '#1e293b', borderBottom: '1px solid #334155', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#e2e8f0', flex: 1 }}>{test.title}</div>
                <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5, background: isFullscreen ? '#166534' : '#7f1d1d', color: isFullscreen ? '#4ade80' : '#f87171', fontWeight: 600 }}>
                    {isFullscreen ? 'Fullscreen ✓' : 'No Fullscreen'}
                </span>
                <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5, background: webcamError ? '#7f1d1d' : '#166534', color: webcamError ? '#f87171' : '#4ade80', fontWeight: 600 }}>
                    {webcamError ? 'No Cam' : 'Cam Live'}
                </span>
                {malpracticeCount > 0 && <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5, background: '#7f1d1d', color: '#f87171', fontWeight: 700 }}>⚠ {malpracticeCount}/{LIMIT}</span>}
                {test.testType === 'Mixed' && (
                    <div style={{ display: 'flex', gap: 4, background: '#0f172a', borderRadius: 8, padding: 3 }}>
                        {['mcq', 'coding'].map(s => (
                            <button key={s} onClick={() => setSection(s)} style={{ padding: '4px 12px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', background: section === s ? '#4F46E5' : 'transparent', color: section === s ? '#fff' : '#64748b' }}>
                                {s === 'mcq' ? `MCQ (${totalMCQ})` : `Coding (${totalCoding})`}
                            </button>
                        ))}
                    </div>
                )}
                <div style={{ fontSize: 18, fontWeight: 800, color: timerColor, fontVariantNumeric: 'tabular-nums', minWidth: 72, textAlign: 'center' }}>
                    {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </div>
                <button onClick={() => setShowExitModal(true)} style={{ padding: '6px 14px', background: '#334155', color: '#94a3b8', border: '1px solid #475569', borderRadius: 7, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>Exit</button>
                <button onClick={() => { if (window.confirm('Submit test? Cannot be undone.')) doSubmit(false, 'manual'); }} style={{ padding: '6px 18px', background: '#EF4444', color: '#fff', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Submit</button>
            </div>

            {/* Webcam preview */}
            {!webcamError && (
                <div style={{ position: 'fixed', bottom: 16, right: 16, zIndex: 1000, borderRadius: 10, overflow: 'hidden', border: '2px solid #22c55e', width: 140, height: 100 }}>
                    <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
                </div>
            )}

            <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                {/* MCQ */}
                {(section === 'mcq' || test.testType === 'MCQ') && totalMCQ > 0 && (
                    <>
                        <div style={{ width: 200, background: '#1e293b', borderRight: '1px solid #334155', padding: 14, overflowY: 'auto', flexShrink: 0 }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 10, textTransform: 'uppercase' }}>Questions</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {test.mcqQuestions.map((_, i) => (
                                    <button key={i} onClick={() => setCurrentQ(i)}
                                        style={{ width: 34, height: 34, borderRadius: 6, border: `2px solid ${qStatus(i)}`, background: qStatus(i) === 'var(--border)' ? 'transparent' : qStatus(i) + '33', color: '#e2e8f0', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                                        {i + 1}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div style={{ flex: 1, padding: 24, overflowY: 'auto', background: '#0f172a' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                                <span style={{ fontSize: 13, color: '#64748b' }}>Q {currentQ + 1} of {totalMCQ}</span>
                                <span style={{ fontSize: 12, color: '#4F46E5', fontWeight: 600 }}>{test.mcqQuestions[currentQ]?.marks || 1} marks</span>
                            </div>
                            <div style={{ background: '#1e293b', borderRadius: 12, padding: 20, marginBottom: 16 }}>
                                <div style={{ fontSize: 16, fontWeight: 600, color: '#e2e8f0', marginBottom: 20, lineHeight: 1.6 }}>{test.mcqQuestions[currentQ]?.question}</div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {test.mcqQuestions[currentQ]?.options?.map((opt, oi) => (
                                        <button key={oi} onClick={() => { const a = [...mcqAnswers]; a[currentQ] = oi; setMcqAnswers(a); }}
                                            style={{ padding: '12px 16px', border: `2px solid ${mcqAnswers[currentQ] === oi ? '#4F46E5' : '#334155'}`, borderRadius: 10, background: mcqAnswers[currentQ] === oi ? '#1e1b4b' : '#0f172a', color: mcqAnswers[currentQ] === oi ? '#818CF8' : '#94a3b8', fontSize: 14, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: 'all 0.15s' }}>
                                            {String.fromCharCode(65 + oi)}. {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button onClick={() => setCurrentQ(q => Math.max(0, q - 1))} disabled={currentQ === 0} style={{ padding: '8px 16px', background: '#1e293b', color: '#94a3b8', border: '1px solid #334155', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>← Prev</button>
                                <button onClick={() => { setMarkedReview(s => { const n = new Set(s); n.has(currentQ) ? n.delete(currentQ) : n.add(currentQ); return n; }); }} style={{ padding: '8px 16px', background: '#3a2e1a', color: '#fbbf24', border: '1px solid #F59E0B', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                                    {markedReview.has(currentQ) ? 'Unmark' : 'Mark Review'}
                                </button>
                                <button onClick={() => setCurrentQ(q => Math.min(totalMCQ - 1, q + 1))} disabled={currentQ === totalMCQ - 1} style={{ padding: '8px 16px', background: '#4F46E5', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600 }}>Next →</button>
                            </div>
                        </div>
                    </>
                )}

                {/* Coding */}
                {(section === 'coding' || test.testType === 'Coding') && totalCoding > 0 && (
                    <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                        <div style={{ width: '40%', borderRight: '1px solid #334155', overflowY: 'auto', background: '#1e293b', padding: 20 }}>
                            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                                {test.codingQuestions.map((q, i) => (
                                    <button key={i} onClick={() => setActiveCodingQ(i)} style={{ padding: '5px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', background: activeCodingQ === i ? '#4F46E5' : '#334155', color: activeCodingQ === i ? '#fff' : '#94a3b8' }}>P{i + 1}</button>
                                ))}
                            </div>
                            {test.codingQuestions[activeCodingQ] && (() => {
                                const q = test.codingQuestions[activeCodingQ];
                                return (
                                    <>
                                        <div style={{ fontSize: 17, fontWeight: 700, color: '#e2e8f0', marginBottom: 8 }}>{q.title}</div>
                                        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                                            <span style={{ padding: '2px 8px', borderRadius: 5, fontSize: 11, fontWeight: 700, background: q.difficulty === 'Easy' ? '#1a3a2a' : q.difficulty === 'Medium' ? '#3a2e1a' : '#3a1a1a', color: q.difficulty === 'Easy' ? '#4ade80' : q.difficulty === 'Medium' ? '#fbbf24' : '#f87171' }}>{q.difficulty}</span>
                                            <span style={{ padding: '2px 8px', borderRadius: 5, fontSize: 11, background: '#1e1b4b', color: '#818CF8', fontWeight: 600 }}>{q.marks} marks</span>
                                        </div>
                                        <div style={{ fontSize: 14, color: '#94a3b8', lineHeight: 1.7, marginBottom: 12, whiteSpace: 'pre-wrap' }}>{q.statement}</div>
                                        {q.examples?.filter(ex => ex.input || ex.output).map((ex, i) => (
                                            <div key={i} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontFamily: 'monospace', fontSize: 13 }}>
                                                <div style={{ color: '#475569', marginBottom: 4, fontSize: 11 }}>Example {i + 1}</div>
                                                <div><span style={{ color: '#475569' }}>Input: </span><span style={{ color: '#4ade80' }}>{ex.input || '(empty)'}</span></div>
                                                <div><span style={{ color: '#475569' }}>Output: </span><span style={{ color: '#60A5FA' }}>{ex.output}</span></div>
                                            </div>
                                        ))}
                                        {q.testCases?.length > 0 && (
                                            <div style={{ marginTop: 8 }}>
                                                <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 8, textTransform: 'uppercase' }}>Sample Cases</div>
                                                {q.testCases.map((tc, i) => (
                                                    <div key={i} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, padding: '8px 12px', marginBottom: 6, fontFamily: 'monospace', fontSize: 12 }}>
                                                        <div><span style={{ color: '#475569' }}>Input: </span><span style={{ color: '#4ade80' }}>{tc.input || '(empty)'}</span></div>
                                                        <div><span style={{ color: '#475569' }}>Expected: </span><span style={{ color: '#60a5fa' }}>{tc.expectedOutput}</span></div>
                                                    </div>
                                                ))}
                                                {q.hiddenCount > 0 && <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>+ {q.hiddenCount} hidden test case(s)</div>}
                                            </div>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#1E1E1E' }}>
                            <div style={{ background: '#252526', padding: '6px 14px', display: 'flex', gap: 10, alignItems: 'center', flexShrink: 0 }}>
                                <select value={codingAnswers[activeCodingQ]?.language || 'python'}
                                    onChange={e => { const ca = [...codingAnswers]; ca[activeCodingQ] = { ...ca[activeCodingQ], language: e.target.value, code: test.codingQuestions[activeCodingQ]?.starterCode?.[e.target.value] || STARTER[e.target.value] }; setCodingAnswers(ca); }}
                                    style={{ padding: '4px 10px', background: '#3C3C3C', color: '#D4D4D4', border: '1px solid #555', borderRadius: 6, fontSize: 13, outline: 'none', fontFamily: 'inherit' }}>
                                    <option value="python">Python</option>
                                    <option value="javascript">JavaScript</option>
                                    <option value="java">Java</option>
                                    <option value="cpp">C++</option>
                                </select>
                                <div style={{ flex: 1 }} />
                                <button onClick={() => handleRunCode(activeCodingQ)} disabled={isRunning}
                                    style={{ padding: '5px 16px', background: isRunning ? '#1a5c2e' : '#22C55E', color: '#fff', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: isRunning ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                                    {isRunning ? 'Running...' : '▶ Run'}
                                </button>
                            </div>
                            <div style={{ flex: 1, overflow: 'hidden' }}>
                                <Editor height="100%" language={codingAnswers[activeCodingQ]?.language || 'python'}
                                    value={codingAnswers[activeCodingQ]?.code || ''}
                                    onChange={v => { const ca = [...codingAnswers]; ca[activeCodingQ] = { ...ca[activeCodingQ], code: v || '' }; setCodingAnswers(ca); }}
                                    theme="vs-dark" options={{ fontSize: 13, minimap: { enabled: false }, scrollBeyondLastLine: false, padding: { top: 8 } }} />
                            </div>
                            <div style={{ height: 160, background: '#1E1E1E', borderTop: '1px solid #3C3C3C', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
                                <div style={{ padding: '6px 14px', background: '#252526', borderBottom: '1px solid #3C3C3C', display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <span style={{ fontSize: 11, color: '#9CDCFE', fontWeight: 600 }}>Custom Input</span>
                                    <input value={codingAnswers[activeCodingQ]?.customInput || ''}
                                        onChange={e => { const ca = [...codingAnswers]; ca[activeCodingQ] = { ...ca[activeCodingQ], customInput: e.target.value }; setCodingAnswers(ca); }}
                                        placeholder="Enter input (optional)"
                                        style={{ flex: 1, background: '#3C3C3C', border: '1px solid #555', borderRadius: 5, padding: '4px 10px', color: '#D4D4D4', fontSize: 12, outline: 'none', fontFamily: 'monospace' }} />
                                </div>
                                <div style={{ flex: 1, padding: '8px 14px', overflowY: 'auto' }}>
                                    <pre style={{ margin: 0, fontFamily: "'Fira Code',monospace", fontSize: 12, color: codingAnswers[activeCodingQ]?.isError ? '#F48771' : '#4EC9B0', whiteSpace: 'pre-wrap' }}>
                                        {isRunning ? 'Running...' : codingAnswers[activeCodingQ]?.output || 'Click Run to execute your code'}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── TestResult ───────────────────────────────────────────────────────────────
function TestResult({ test, result, onBack }) {
    if (!result) return (
        <div className="lms-page">
            <div className="empty-state"><p>Result not found.</p><button className="btn-primary" onClick={onBack}>Back</button></div>
        </div>
    );
    const passed = result.resultStatus === 'Pass';
    return (
        <div className="lms-page">
            <button className="btn-outline" onClick={onBack} style={{ marginBottom: 20 }}>← Back to Tests</button>
            <div className="card" style={{ textAlign: 'center', marginBottom: 20 }}>
                <div style={{ fontSize: 56, marginBottom: 12 }}>{passed ? '🏆' : '📚'}</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: passed ? '#22C55E' : '#EF4444', marginBottom: 4 }}>{passed ? 'PASSED' : 'FAILED'}</div>
                <div style={{ fontSize: 36, fontWeight: 800, color: 'var(--text)', marginBottom: 4 }}>{result.totalScore} / {result.totalMarks}</div>
                <div style={{ fontSize: 18, color: 'var(--text-muted)', marginBottom: 16 }}>{result.percentage}%</div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 20, fontSize: 13, color: 'var(--text-muted)' }}>
                    {result.mcqScore > 0 && <span>MCQ: {result.mcqScore}</span>}
                    {result.codingScore > 0 && <span>Coding: {result.codingScore}</span>}
                    {result.tabSwitchCount > 0 && <span style={{ color: '#EF4444' }}>Tab switches: {result.tabSwitchCount}</span>}
                </div>
            </div>
            {result.codingSubmissions?.length > 0 && (
                <div className="card">
                    <div className="card-title">Coding Results</div>
                    {result.codingSubmissions.map((s, i) => (
                        <div key={i} style={{ padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 600, color: 'var(--text)' }}>Problem {i + 1}: {test.codingQuestions?.[s.questionIndex]?.title}</span>
                                <span style={{ fontWeight: 700, color: s.status === 'Accepted' ? '#22C55E' : '#EF4444' }}>{s.marks}/{test.codingQuestions?.[s.questionIndex]?.marks || 10} pts</span>
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{s.status} &bull; {s.passedTestCases}/{s.totalTestCases} test cases</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
