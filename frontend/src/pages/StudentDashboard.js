import React, { useState, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import NotificationBell from '../components/NotificationBell';
import {
  LayoutDashboard, BookOpen, GraduationCap, Code2, ClipboardCheck,
  FlaskConical, Video, Settings as SettingsIcon, LogOut,
  CheckCircle2, TrendingUp, Trophy, Award,
  Users, Clock, BarChart3, FileText,
  User, Link2, AlertTriangle, ChevronRight,
  Target, ClipboardList, Star, FileCode2,
  Pencil, Paperclip, ArrowLeft, Upload, Menu, Bot
} from 'lucide-react';
import {
  getCourses, getEnrolledCourses, enrollCourse, getCourse, completeModule,
  getQuizzes, getQuiz, submitQuiz, getMyQuizAttempts, getCodingStats, getMySubmissions,
  getEnrolledPortalCourses
} from '../api';
import CodingPractice from './CodingPractice';
import Settings from './Settings';
import PortalCourses from './PortalCourses';
import StudentTests from './StudentTests';
import StudentLiveClasses from './StudentLiveClasses';
import EdBot from './EdBot';
import '../styles/lms.css';
import '../styles/dashboard-premium.css';
import '../styles/premium-ui.css';

const TABS = [
  { id: 'home', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'courses', label: 'Courses', Icon: BookOpen },
  { id: 'learning', label: 'My Learning', Icon: GraduationCap },
  { id: 'coding', label: 'Coding Practice', Icon: Code2 },
  { id: 'quiz', label: 'Quizzes', Icon: ClipboardCheck },
  { id: 'tests', label: 'Tests', Icon: FlaskConical },
  { id: 'live', label: 'Live Classes', Icon: Video },
  { id: 'edbot', label: 'Ed Bot', Icon: Bot, badge: 'AI' },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
];

const CATEGORY_COLORS = {
  Java: '#FF6B35', Python: '#3776AB', 'MERN Stack': '#61DAFB',
  DSA: '#8B5CF6', Aptitude: '#F59E0B', 'Communication Skills': '#22C55E',
  'Resume Building': '#EC4899', Other: '#64748B'
};

export default function StudentDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('home');
  const [courses, setCourses] = useState([]);
  const [enrolled, setEnrolled] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [codingStats, setCodingStats] = useState(null);
  const [quizAttempts, setQuizAttempts] = useState([]);
  const [portalEnrolled, setPortalEnrolled] = useState([]);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  const [activeCourse, setActiveCourse] = useState(null);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [quizResult, setQuizResult] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [courseMode, setCourseMode] = useState('faculty');
  const [directPortalCourseId, setDirectPortalCourseId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, e, q, cs, qa, pe] = await Promise.all([
        getCourses(), getEnrolledCourses(), getQuizzes(),
        getCodingStats(), getMyQuizAttempts(), getEnrolledPortalCourses()
      ]);
      setCourses(Array.isArray(c) ? c : []);
      setEnrolled(Array.isArray(e) ? e : []);
      setQuizzes(Array.isArray(q) ? q : []);
      setCodingStats(cs);
      setQuizAttempts(Array.isArray(qa) ? qa : []);
      setPortalEnrolled(Array.isArray(pe) ? pe : []);
    } catch (err) { console.error(err); }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleEnroll = async (courseId) => {
    const res = await enrollCourse(courseId);
    if (res._id) { showToast('Enrolled successfully!'); loadData(); }
    else showToast(res.msg || 'Failed to enroll', 'error');
  };

  const enrolledIds = enrolled.map(e => e.courseId?._id);
  const avgProgress = enrolled.length > 0
    ? Math.round(enrolled.reduce((s, e) => s + (e.completionPercent || 0), 0) / enrolled.length)
    : 0;

  const closeSidebar = () => setSidebarOpen(false);
  const handleNavClick = (tabId) => {
    setTab(tabId);
    setActiveCourse(null);
    setActiveQuiz(null);
    setQuizResult(null);
    closeSidebar();
  };

  return (
    <div className="lms-layout">
      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}

      <div className={`sidebar-overlay ${sidebarOpen ? 'mobile-open' : ''}`} onClick={closeSidebar} />

      {/* Mobile top bar */}
      <div className="mobile-topbar">
        <button className="mobile-menu-btn" style={{ position: 'static', display: 'flex' }} onClick={() => setSidebarOpen(o => !o)}>
          <Menu size={20} />
        </button>
        <span className="mobile-topbar-title">EduLearn</span>
        <NotificationBell onNavigate={(tabId) => { setTab(tabId); closeSidebar(); }} />
      </div>

      <aside className={`lms-sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-logo" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GraduationCap size={22} color="#fff" />
          </span>
          <div>
            <div className="brand-name">EduLearn</div>
            <div className="brand-sub">LMS Platform</div>
          </div>
        </div>
        <div className="sidebar-user">
          <div className="s-avatar">{user?.name?.[0]?.toUpperCase()}</div>
          <div style={{ flex: 1 }}>
            <div className="s-name">{user?.name}</div>
            <div className="s-role">Student</div>
          </div>
          <NotificationBell onNavigate={(tabId) => { setTab(tabId); closeSidebar(); }} />
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section">Main Menu</div>
          {TABS.map(t => (
            <button key={t.id} className={`nav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => handleNavClick(t.id)}>
              <t.Icon size={18} strokeWidth={2} style={{ flexShrink: 0 }} />
              {t.label}
              {t.badge && (
                <span style={{
                  marginLeft: 'auto', fontSize: 9, fontWeight: 800, letterSpacing: 0.4,
                  background: tab === t.id ? 'rgba(255,255,255,0.25)' : 'linear-gradient(135deg,#7c3aed,#6366f1)',
                  color: '#fff', padding: '2px 6px', borderRadius: 6,
                  boxShadow: tab === t.id ? 'none' : '0 2px 6px rgba(124,58,237,0.4)',
                }}>
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="logout-btn" onClick={() => { closeSidebar(); onLogout(); }}>
            <LogOut size={16} strokeWidth={2} /> Logout
          </button>
        </div>
      </aside>

      <main className="lms-main">
        {tab === 'home' && (
          <HomeTab user={user} enrolled={enrolled} codingStats={codingStats}
            quizAttempts={quizAttempts} avgProgress={avgProgress} setTab={setTab} />
        )}
        {tab === 'courses' && courseMode === 'portal' && (
          <PortalCourses
            onBack={() => { setCourseMode('faculty'); setDirectPortalCourseId(null); }}
            directCourseId={directPortalCourseId}
            onDirectCourseOpened={() => setDirectPortalCourseId(null)}
          />
        )}
        {tab === 'courses' && courseMode === 'faculty' && !activeCourse && (
          <CoursesTab
            courses={courses} enrolledIds={enrolledIds} onEnroll={handleEnroll}
            categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter}
            courseMode={courseMode} setCourseMode={setCourseMode}
            onView={async (id) => { const data = await getCourse(id); setActiveCourse(data); }}
          />
        )}
        {tab === 'courses' && courseMode === 'faculty' && activeCourse && (
          <CourseView
            data={activeCourse}
            enrollment={enrolled.find(e => e.courseId?._id === activeCourse.course?._id)}
            onBack={() => setActiveCourse(null)}
            onComplete={async (moduleId) => {
              await completeModule(activeCourse.course._id, moduleId);
              const data = await getCourse(activeCourse.course._id);
              setActiveCourse(data); loadData();
              showToast('Module completed!');
            }}
          />
        )}
        {tab === 'learning' && (
          <MyLearningTab
            enrolled={enrolled} portalEnrolled={portalEnrolled}
            onView={async (id) => { const data = await getCourse(id); setActiveCourse(data); setTab('courses'); }}
            onViewPortal={(id) => { setDirectPortalCourseId(id); setCourseMode('portal'); setTab('courses'); }}
          />
        )}
        {tab === 'coding' && <CodingPractice onBack={() => setTab('home')} />}
        {tab === 'quiz' && !activeQuiz && !quizResult && (
          <QuizListTab quizzes={quizzes} quizAttempts={quizAttempts}
            onStart={async (id) => { const q = await getQuiz(id); setActiveQuiz(q); }} />
        )}
        {tab === 'quiz' && activeQuiz && !quizResult && (
          <QuizAttempt quiz={activeQuiz} onSubmit={async (answers, timeTaken) => {
            const res = await submitQuiz(activeQuiz._id, answers, timeTaken);
            setQuizResult(res); setActiveQuiz(null); loadData();
          }} onBack={() => setActiveQuiz(null)} />
        )}
        {tab === 'quiz' && quizResult && (
          <QuizResult result={quizResult} onBack={() => setQuizResult(null)} />
        )}
        {tab === 'settings' && <Settings user={user} onLogout={onLogout} />}
        {tab === 'tests' && <StudentTests onBack={() => setTab('home')} />}
        {tab === 'live' && <StudentLiveClasses />}
        {tab === 'edbot' && <div className="edbot-fullheight"><EdBot user={user} /></div>}
      </main>
    </div>
  );
}

// ============ HOME TAB ============
function HomeTab({ user, enrolled, codingStats, quizAttempts, avgProgress, setTab }) {
  const completed = enrolled.filter(e => e.isCompleted).length;

  const STAT_CARDS = [
    { label: 'Enrolled', value: enrolled.length, Icon: BookOpen, color: '#6366F1', bg: 'linear-gradient(135deg,#EEF2FF,#E0E7FF)', border: 'rgba(99,102,241,0.2)' },
    { label: 'Completed', value: completed, Icon: CheckCircle2, color: '#22C55E', bg: 'linear-gradient(135deg,#F0FDF4,#DCFCE7)', border: 'rgba(34,197,94,0.2)' },
    { label: 'Solved', value: codingStats?.totalSolved || 0, Icon: Code2, color: '#8B5CF6', bg: 'linear-gradient(135deg,#F5F3FF,#EDE9FE)', border: 'rgba(139,92,246,0.2)' },
    { label: 'Quizzes', value: quizAttempts.length, Icon: ClipboardCheck, color: '#F59E0B', bg: 'linear-gradient(135deg,#FFFBEB,#FEF3C7)', border: 'rgba(245,158,11,0.2)' },
  ];

  const greetingTime = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="lms-page" style={{ background: 'var(--bg)', minHeight: '100%' }}>

      {/* HERO WELCOME */}
      <div style={{
        background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 50%, #6366F1 100%)',
        borderRadius: 20, padding: '28px 32px', marginBottom: 24,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 16, position: 'relative', overflow: 'hidden',
        boxShadow: '0 8px 32px rgba(99,102,241,0.35)',
      }}>
        <div style={{ position: 'absolute', top: -30, right: -30, width: 180, height: 180, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
        <div style={{ position: 'absolute', bottom: -40, right: 80, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: 500, marginBottom: 6, letterSpacing: 0.3 }}>
            {greetingTime()}, {user?.name?.split(' ')[0] || 'Student'}
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#fff', letterSpacing: -0.5, marginBottom: 6 }}>
            Ready to learn something new today?
          </div>
          <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.75)', fontWeight: 400, maxWidth: 380 }}>
            You've completed {completed} course{completed !== 1 ? 's' : ''} so far. Keep the momentum going!
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24, zIndex: 1, flexWrap: 'wrap' }}>
          {[
            { Icon: TrendingUp, val: avgProgress + '%', lbl: 'Avg Progress' },
            { Icon: Code2, val: codingStats?.totalSolved || 0, lbl: 'Problems Solved' },
          ].map(({ Icon, val, lbl }) => (
            <div key={lbl} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.8 }}>{lbl}</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#fff', lineHeight: 1, display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                <Icon size={18} /> {val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* STAT CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 24 }}>
        {STAT_CARDS.map(s => (
          <div key={s.label} style={{
            background: s.bg, border: `1.5px solid ${s.border}`,
            borderRadius: 16, padding: '18px 20px',
            transition: 'all 0.25s cubic-bezier(0.4,0,0.2,1)', cursor: 'default',
          }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = `0 12px 28px ${s.border}`; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 9, background: `${s.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <s.Icon size={18} color={s.color} strokeWidth={2} />
              </div>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: s.color, boxShadow: `0 0 8px ${s.color}` }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: s.color, letterSpacing: -1, lineHeight: 1, marginBottom: 4 }}>{s.value}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748B', letterSpacing: 0.2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* MIDDLE ROW */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>

        {/* Overall Progress */}
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, padding: '22px 24px', boxShadow: 'var(--card-shadow)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <BarChart3 size={15} color="#6366F1" /> Overall Progress
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#6366F1', background: 'rgba(99,102,241,0.1)', padding: '3px 10px', borderRadius: 20 }}>
              {avgProgress >= 70 ? 'Great' : avgProgress >= 40 ? 'Good' : 'Start'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
            <div style={{ position: 'relative', width: 100, height: 100 }}>
              <svg width="100" height="100" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="50" cy="50" r="40" fill="none" stroke="var(--border)" strokeWidth="8" />
                <circle cx="50" cy="50" r="40" fill="none" stroke="url(#prog)" strokeWidth="8"
                  strokeDasharray={`${2 * Math.PI * 40}`}
                  strokeDashoffset={`${2 * Math.PI * 40 * (1 - avgProgress / 100)}`}
                  strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
                <defs>
                  <linearGradient id="prog" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4F46E5" />
                    <stop offset="100%" stopColor="#7C3AED" />
                  </linearGradient>
                </defs>
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: '#4F46E5', letterSpacing: -1 }}>{avgProgress}%</span>
              </div>
            </div>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', marginBottom: 10 }}>Average course completion</div>
          <div style={{ display: 'flex', justifyContent: 'space-around' }}>
            {[
              { Icon: BookOpen, v: enrolled.length, l: 'Enrolled' },
              { Icon: CheckCircle2, v: completed, l: 'Done' },
              { Icon: ClipboardCheck, v: quizAttempts.length, l: 'Quizzes' },
            ].map(({ Icon, v, l }) => (
              <div key={l} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
                  <Icon size={14} /> {v}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Coding Stats */}
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, padding: '22px 24px', boxShadow: 'var(--card-shadow)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Trophy size={15} color="#8B5CF6" /> Coding Stats
            </div>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#8B5CF6' }}>{codingStats?.totalSolved || 0} solved</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              ['Easy', '#22C55E', 'rgba(34,197,94,0.12)', codingStats?.byDifficulty?.Easy || 0, 20],
              ['Medium', '#F59E0B', 'rgba(245,158,11,0.12)', codingStats?.byDifficulty?.Medium || 0, 20],
              ['Hard', '#EF4444', 'rgba(239,68,68,0.12)', codingStats?.byDifficulty?.Hard || 0, 10],
            ].map(([label, color, bg, val, max]) => (
              <div key={label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block' }} />
                    {label}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>{val}</span>
                </div>
                <div style={{ height: 7, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(val / max * 100, 100)}%`, background: color, borderRadius: 99, transition: 'width 0.8s ease', boxShadow: `0 0 8px ${color}60` }} />
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14, padding: '10px 14px', background: 'rgba(99,102,241,0.06)', borderRadius: 10, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total Submissions</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#6366F1' }}>{codingStats?.totalSubmissions || 0}</span>
          </div>
        </div>
      </div>

      {/* CONTINUE LEARNING */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, padding: '22px 24px', boxShadow: 'var(--card-shadow)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <BookOpen size={15} color="#4F46E5" /> Continue Learning
          </div>
          {enrolled.length > 0 && (
            <button onClick={() => setTab('learning')} style={{ fontSize: 12, color: '#6366F1', fontWeight: 600, background: 'rgba(99,102,241,0.08)', border: 'none', borderRadius: 8, padding: '5px 12px', cursor: 'pointer', fontFamily: 'inherit' }}>
              View all &rarr;
            </button>
          )}
        </div>
        {enrolled.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 20px' }}>
            <div style={{ marginBottom: 10 }}><BookOpen size={44} color="#CBD5E1" /></div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>No courses enrolled yet</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>Browse our catalog and start learning today</div>
            <button className="btn-primary" onClick={() => setTab('courses')} style={{ padding: '10px 24px' }}>Browse Courses</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {enrolled.slice(0, 4).map((e, i) => (
              <div key={e._id} style={{
                display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px',
                background: 'var(--bg)', borderRadius: 12, border: '1px solid var(--border)',
                transition: 'all 0.2s ease', cursor: 'pointer',
              }}
                onMouseEnter={el => { el.currentTarget.style.borderColor = 'rgba(99,102,241,0.35)'; el.currentTarget.style.background = 'rgba(99,102,241,0.04)'; }}
                onMouseLeave={el => { el.currentTarget.style.borderColor = 'var(--border)'; el.currentTarget.style.background = 'var(--bg)'; }}
                onClick={() => setTab('courses')}>
                <div style={{
                  width: 40, height: 40, borderRadius: 10,
                  background: `linear-gradient(135deg, ${['#EEF2FF', '#F0FDF4', '#FFFBEB', '#FDF4FF'][i % 4]}, ${['#E0E7FF', '#DCFCE7', '#FEF3C7', '#FAE8FF'][i % 4]})`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <BookOpen size={18} color={['#6366F1', '#22C55E', '#F59E0B', '#8B5CF6'][i % 4]} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.courseId?.title}</div>
                  <div style={{ height: 5, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${e.completionPercent || 0}%`, background: 'linear-gradient(90deg,#4F46E5,#7C3AED)', borderRadius: 99, transition: 'width 0.6s ease' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#6366F1' }}>{e.completionPercent || 0}%</span>
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 2 }}>
                    {e.isCompleted ? <><CheckCircle2 size={10} color="#22C55E" /> Done</> : 'Continue'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============ COURSES TAB ============
function CoursesTab({ courses, enrolledIds, onEnroll, categoryFilter, setCategoryFilter, onView, courseMode, setCourseMode }) {
  const categories = ['', 'Java', 'Python', 'MERN Stack', 'DSA', 'Aptitude', 'Communication Skills', 'Resume Building'];
  const filtered = categoryFilter ? courses.filter(c => c.category === categoryFilter) : courses;

  return (
    <div className="lms-page">
      <div className="page-header">
        <div className="page-title">Courses</div>
        <div className="page-sub">Learn from faculty or self-paced portal courses</div>
      </div>

      {/* Course Mode Toggle */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 24, background: 'var(--lms-input-bg)', borderRadius: 12, padding: 4, width: 'fit-content', border: '1px solid var(--border)' }}>
        <button onClick={() => setCourseMode('faculty')} style={{
          padding: '9px 24px', borderRadius: 10, border: 'none', cursor: 'pointer',
          fontSize: 14, fontWeight: 600, fontFamily: 'inherit', transition: 'all 0.2s',
          background: courseMode === 'faculty' ? 'linear-gradient(135deg, #4F46E5, #6366F1)' : 'transparent',
          color: courseMode === 'faculty' ? '#fff' : 'var(--text-muted)',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <User size={14} /> Faculty Courses
        </button>
        <button onClick={() => setCourseMode('portal')} style={{
          padding: '9px 24px', borderRadius: 10, border: 'none', cursor: 'pointer',
          fontSize: 14, fontWeight: 600, fontFamily: 'inherit', transition: 'all 0.2s',
          background: courseMode === 'portal' ? 'linear-gradient(135deg, #22C55E, #16A34A)' : 'transparent',
          color: courseMode === 'portal' ? '#fff' : 'var(--text-muted)',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <GraduationCap size={14} /> Portal Courses
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {categories.map(cat => (
          <button key={cat} className={`btn-sm ${categoryFilter === cat ? 'btn-primary' : 'btn-outline'}`} onClick={() => setCategoryFilter(cat)}>
            {cat || 'All'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><BookOpen size={40} color="#CBD5E1" /></div>
          <p>No faculty courses available yet.</p>
          <button className="btn-primary" onClick={() => setCourseMode('portal')}>Browse Portal Courses</button>
        </div>
      ) : (
        <div className="courses-grid">
          {filtered.map(course => (
            <div key={course._id} className="course-card" onClick={() => onView(course._id)}>
              <div className="course-thumb" style={{ background: `linear-gradient(135deg, ${CATEGORY_COLORS[course.category] || '#4F46E5'}22, ${CATEGORY_COLORS[course.category] || '#4F46E5'}44)` }}>
                <BookOpen size={32} color={CATEGORY_COLORS[course.category] || '#4F46E5'} />
              </div>
              <div className="course-body">
                <div className="course-category">{course.category}</div>
                <div className="course-title">{course.title}</div>
                <div className="course-desc">{course.description}</div>
                <div className="course-meta">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    <User size={11} /> {course.facultyId?.name}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    <Users size={11} /> {course.enrolledCount || 0} enrolled
                  </span>
                  {course.duration && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Clock size={11} /> {course.duration}
                    </span>
                  )}
                </div>
                <div className="course-footer">
                  <span className={`level-badge ${course.level}`}>{course.level}</span>
                  {enrolledIds.includes(course._id) ? (
                    <span style={{ fontSize: 12, color: '#22C55E', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}>
                      <CheckCircle2 size={12} /> Enrolled
                    </span>
                  ) : (
                    <button className="btn-sm btn-primary" onClick={e => { e.stopPropagation(); onEnroll(course._id); }}>Enroll</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ YOUTUBE EMBED HELPER ============
function getYouTubeEmbedUrl(url) {
  if (!url) return null;
  if (url.includes('youtube.com/embed/')) return url;
  const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortsMatch = url.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/);
  if (shortsMatch) return `https://www.youtube.com/embed/${shortsMatch[1]}`;
  return null;
}

function MarkdownContent({ content }) {
  if (!content) return null;
  return (
    <div className="md-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

// ============ COURSE VIEW ============
function CourseView({ data, enrollment, onBack, onComplete }) {
  const { course, modules = [] } = data;
  const completedIds = enrollment?.completedModules || [];
  const [activeModule, setActiveModule] = useState(null);

  const embedUrl = activeModule ? getYouTubeEmbedUrl(activeModule.videoUrl) : null;
  const isCompleted = activeModule && completedIds.includes(activeModule._id);

  return (
    <div className="lms-page">
      <button className="btn-outline" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6 }} onClick={onBack}>
        <ArrowLeft size={14} /> Back to Courses
      </button>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
        <div>
          {/* Course Info */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--lms-text)', marginBottom: 6 }}>{course.title}</div>
            <div style={{ fontSize: 14, color: 'var(--lms-text-muted)', marginBottom: 12 }}>{course.description}</div>
            <div style={{ display: 'flex', gap: 12, fontSize: 13, color: 'var(--lms-text-muted)', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <User size={12} /> {course.facultyId?.name}
              </span>
              <span className={`level-badge ${course.level}`}>{course.level}</span>
            </div>
            {enrollment && (
              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                  <span style={{ fontWeight: 600, color: 'var(--lms-text)' }}>Progress</span>
                  <span style={{ color: '#4F46E5', fontWeight: 700 }}>{enrollment.completionPercent || 0}%</span>
                </div>
                <div className="progress-bar-wrap">
                  <div className="progress-bar-fill" style={{ width: `${enrollment.completionPercent || 0}%` }} />
                </div>
              </div>
            )}
          </div>

          {activeModule ? (
            <div>
              {/* Module Header */}
              <div className="card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--lms-text)' }}>{activeModule.title}</div>
                  {activeModule.duration && (
                    <div style={{ fontSize: 12, color: 'var(--lms-text-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={11} /> {activeModule.duration}
                    </div>
                  )}
                </div>
                {isCompleted
                  ? <span style={{ background: 'rgba(34,197,94,0.12)', color: '#16A34A', padding: '5px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} /> Completed
                  </span>
                  : enrollment && (
                    <button className="btn-primary" style={{ fontSize: 13, padding: '8px 18px', display: 'flex', alignItems: 'center', gap: 6 }} onClick={() => onComplete(activeModule._id)}>
                      <CheckCircle2 size={13} /> Mark Complete
                    </button>
                  )
                }
              </div>

              {/* Video */}
              {activeModule.videoUrl && (
                <div className="card" style={{ marginBottom: 16, padding: 0, overflow: 'hidden' }}>
                  <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--lms-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Video size={16} color="#4F46E5" />
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--lms-text)' }}>Video Lecture</span>
                  </div>
                  {embedUrl ? (
                    <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden' }}>
                      <iframe src={embedUrl} title={activeModule.title} frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
                    </div>
                  ) : (
                    <div style={{ padding: '20px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
                      <AlertTriangle size={22} color="#F59E0B" />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--lms-text)', marginBottom: 4 }}>Invalid video URL</div>
                        <a href={activeModule.videoUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: '#4F46E5' }}>
                          Open link externally &rarr;
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Notes */}
              {activeModule.notes ? (
                <div className="card" style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--lms-border)' }}>
                    <Pencil size={15} color="#4F46E5" />
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--lms-text)' }}>Notes</span>
                  </div>
                  <MarkdownContent content={activeModule.notes} />
                </div>
              ) : (
                <div className="card" style={{ marginBottom: 16, textAlign: 'center', padding: '28px 20px' }}>
                  <div style={{ marginBottom: 8 }}><FileText size={32} color="#CBD5E1" /></div>
                  <div style={{ fontSize: 13, color: 'var(--lms-text-muted)' }}>No notes for this module.</div>
                </div>
              )}

              {/* Resources */}
              {activeModule.resources?.length > 0 && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid var(--lms-border)' }}>
                    <Paperclip size={15} color="#4F46E5" />
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--lms-text)' }}>Resources</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {activeModule.resources.map((r, i) => (
                      <a key={i} href={r.url} target="_blank" rel="noreferrer"
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--lms-input-bg)', borderRadius: 8, color: '#4F46E5', fontSize: 13, fontWeight: 600, textDecoration: 'none', border: '1px solid var(--lms-border)', transition: 'all 0.2s' }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = '#4F46E5'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--lms-border)'}>
                        <Link2 size={14} /> {r.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}>
              <div style={{ marginBottom: 12 }}><BookOpen size={48} color="#CBD5E1" /></div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--lms-text)', marginBottom: 6 }}>Select a module to start learning</div>
              <div style={{ fontSize: 13, color: 'var(--lms-text-muted)' }}>Choose any module from the list on the right.</div>
            </div>
          )}
        </div>

        {/* Modules Sidebar */}
        <div className="card" style={{ height: 'fit-content' }}>
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ClipboardList size={15} /> Modules ({modules.length})
          </div>
          {modules.length === 0
            ? <p style={{ fontSize: 13, color: 'var(--lms-text-muted)' }}>No modules yet.</p>
            : modules.map((m, i) => (
              <div key={m._id}
                className={`module-item ${completedIds.includes(m._id) ? 'completed' : ''} ${activeModule?._id === m._id ? 'active-module' : ''}`}
                onClick={() => setActiveModule(m)}>
                <div className="module-num">
                  {completedIds.includes(m._id) ? <CheckCircle2 size={12} /> : i + 1}
                </div>
                <div className="module-info">
                  <div className="module-title">{m.title}</div>
                  {m.duration && (
                    <div className="module-duration" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Clock size={10} /> {m.duration}
                    </div>
                  )}
                </div>
                {activeModule?._id === m._id && <ChevronRight size={14} color="#4F46E5" style={{ flexShrink: 0 }} />}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

// ============ MY LEARNING TAB ============
function MyLearningTab({ enrolled, portalEnrolled, onView, onViewPortal }) {
  const CAT_COLORS_LOCAL = {
    Java: '#FF6B35', Python: '#3776AB', 'MERN Stack': '#61DAFB',
    DSA: '#8B5CF6', Aptitude: '#F59E0B', 'Communication Skills': '#22C55E',
    'Resume Building': '#EC4899', Web: '#06B6D4', Other: '#64748B'
  };
  const CAT_IMAGES_LOCAL = {
    Java: 'https://tse2.mm.bing.net/th/id/OIP.bbYw9a3fwTgtqUn9c0bU9wHaEc?pid=Api&P=0&h=180',
    Python: 'https://wallpaperbat.com/img/9677020-i-redesign-the-python-logo-to-make-it.png',
    DSA: 'https://miro.medium.com/v2/resize:fit:752/0*XN7kA2hIxCeOi6B_.png',
    Web: 'https://tse1.mm.bing.net/th/id/OIP.nFIbaut64KQars166Yz9WgHaD_?pid=Api&P=0&h=180',
    Aptitude: 'https://i.ytimg.com/vi/_QgPw2oqwB4/maxresdefault.jpg'
  };
  const total = enrolled.length + portalEnrolled.length;

  return (
    <div className="lms-page">
      <div className="page-header">
        <div className="page-title">My Learning</div>
        <div className="page-sub">{total} course{total !== 1 ? 's' : ''} enrolled</div>
      </div>

      {total === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Target size={40} color="#CBD5E1" /></div>
          <p>You haven't enrolled in any courses yet.</p>
        </div>
      ) : (
        <>
          {enrolled.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                <User size={14} /> Faculty Courses
                <span style={{ background: '#EEF2FF', color: '#4F46E5', padding: '2px 8px', borderRadius: 6, fontSize: 12 }}>{enrolled.length}</span>
              </div>
              <div className="courses-grid">
                {enrolled.map(e => (
                  <div key={e._id} className="course-card" onClick={() => onView(e.courseId?._id)}>
                    <div className="course-thumb" style={{ background: `linear-gradient(135deg, ${CAT_COLORS_LOCAL[e.courseId?.category] || '#4F46E5'}22, ${CAT_COLORS_LOCAL[e.courseId?.category] || '#4F46E5'}44)` }}>
                      <BookOpen size={32} color={CAT_COLORS_LOCAL[e.courseId?.category] || '#4F46E5'} />
                    </div>
                    <div className="course-body">
                      <div className="course-category">{e.courseId?.category}</div>
                      <div className="course-title">{e.courseId?.title}</div>
                      <div style={{ marginTop: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                          <span style={{ color: 'var(--text-muted)' }}>Progress</span>
                          <span style={{ color: '#4F46E5', fontWeight: 700 }}>{e.completionPercent || 0}%</span>
                        </div>
                        <div className="progress-bar-wrap">
                          <div className="progress-bar-fill" style={{ width: `${e.completionPercent || 0}%` }} />
                        </div>
                      </div>
                      <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {e.isCompleted
                          ? <span style={{ color: '#22C55E', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={12} /> Completed</span>
                          : <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><BookOpen size={12} /> In Progress</span>
                        }
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {portalEnrolled.length > 0 && (
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                <GraduationCap size={14} /> Portal Courses
                <span style={{ background: '#F0FDF4', color: '#166534', padding: '2px 8px', borderRadius: 6, fontSize: 12 }}>{portalEnrolled.length}</span>
              </div>
              <div className="courses-grid">
                {portalEnrolled.map(e => {
                  const course = e.courseId;
                  if (!course) return null;
                  const color = CAT_COLORS_LOCAL[course.category] || '#22C55E';
                  return (
                    <div key={e._id} className="portal-course-card" onClick={() => onViewPortal(course._id)}>
                      <div className="portal-course-thumb">
                        {CAT_IMAGES_LOCAL[course.category]
                          ? <img src={CAT_IMAGES_LOCAL[course.category]} alt={course.title} className="portal-course-img" onError={ev => { ev.target.style.display = 'none'; }} />
                          : null}
                        <div className="portal-course-fallback" style={{ background: `linear-gradient(135deg, ${color}33, ${color}66)`, display: CAT_IMAGES_LOCAL[course.category] ? 'none' : 'flex' }}>
                          <BookOpen size={32} color={color} />
                        </div>
                        <div className="portal-course-overlay">
                          <span className="portal-course-cat-badge" style={{ background: color }}>{course.category}</span>
                        </div>
                      </div>
                      <div className="course-body">
                        <div className="course-category" style={{ color, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <GraduationCap size={12} /> Portal &bull; {course.category}
                        </div>
                        <div className="course-title">{course.title}</div>
                        <div style={{ marginTop: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                            <span style={{ color: 'var(--text-muted)' }}>Progress</span>
                            <span style={{ color: '#22C55E', fontWeight: 700 }}>{e.progressPercent || 0}%</span>
                          </div>
                          <div className="progress-bar-wrap">
                            <div className="progress-bar-fill" style={{ width: `${e.progressPercent || 0}%`, background: 'linear-gradient(90deg, #22C55E, #16A34A)' }} />
                          </div>
                        </div>
                        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                          {e.isCompleted
                            ? <span style={{ color: '#22C55E', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={12} /> Completed</span>
                            : <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><BookOpen size={12} /> {e.completedModules?.length || 0}/{course.modules?.length || 0} modules</span>
                          }
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============ CODING LIST TAB ============
function CodingListTab({ problems, submissions, codingStats, diffFilter, setDiffFilter, onSelect }) {
  const solvedIds = new Set(submissions.filter(s => s.status === 'Accepted').map(s => s.problemId?._id || s.problemId));
  const filtered = diffFilter ? problems.filter(p => p.difficulty === diffFilter) : problems;

  return (
    <div className="lms-page">
      <div className="page-header">
        <div className="page-title">Coding Practice</div>
        <div className="page-sub">Sharpen your skills with coding challenges</div>
      </div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)', marginBottom: 20 }}>
        <div className="stat-card green">
          <div className="stat-icon-box green"><CheckCircle2 size={18} /></div>
          <div><div className="stat-num">{codingStats?.totalSolved || 0}</div><div className="stat-lbl">Solved</div></div>
        </div>
        <div className="stat-card blue">
          <div className="stat-icon-box blue"><Target size={18} /></div>
          <div><div className="stat-num">{codingStats?.totalAttempted || 0}</div><div className="stat-lbl">Attempted</div></div>
        </div>
        <div className="stat-card purple">
          <div className="stat-icon-box purple"><Upload size={18} /></div>
          <div><div className="stat-num">{codingStats?.totalSubmissions || 0}</div><div className="stat-lbl">Submissions</div></div>
        </div>
        <div className="stat-card orange">
          <div className="stat-icon-box orange"><Star size={18} /></div>
          <div><div className="stat-num">{codingStats?.totalMarks || 0}</div><div className="stat-lbl">Marks Earned</div></div>
        </div>
      </div>
      <div className="card">
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {['', 'Easy', 'Medium', 'Hard'].map(d => (
            <button key={d} className={`btn-sm ${diffFilter === d ? 'btn-primary' : 'btn-outline'}`} onClick={() => setDiffFilter(d)}>
              {d || 'All'}
            </button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Code2 size={40} color="#CBD5E1" /></div>
            <p>No problems available yet.</p>
          </div>
        ) : (
          <table className="problems-table">
            <thead><tr><th>#</th><th>Title</th><th>Difficulty</th><th>Category</th><th>Marks</th><th>Status</th></tr></thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr key={p._id} onClick={() => onSelect(p._id)}>
                  <td style={{ color: '#94A3B8' }}>{i + 1}</td>
                  <td style={{ fontWeight: 600 }}>{p.title}</td>
                  <td><span className={`difficulty-badge ${p.difficulty}`}>{p.difficulty}</span></td>
                  <td style={{ color: '#64748B' }}>{p.category}</td>
                  <td style={{ fontWeight: 600 }}>{p.marks}</td>
                  <td>
                    {solvedIds.has(p._id)
                      ? <span style={{ color: '#22C55E', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={12} /> Solved</span>
                      : <span style={{ color: '#94A3B8' }}>-</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ============ CODING EDITOR ============
function CodingEditor({ problem, onBack, onRun, onSubmit }) {
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState(problem.starterCode?.python || '# Write your solution here\n');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [outputType, setOutputType] = useState('');
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const monacoLang = { python: 'python', javascript: 'javascript', java: 'java', cpp: 'cpp' };

  const handleLangChange = (lang) => {
    setLanguage(lang);
    setCode(problem.starterCode?.[lang] || '');
  };

  const handleRun = async () => {
    setRunning(true); setOutput('Running...');
    const res = await onRun(code, language, input);
    setOutput(res.output || 'No output');
    setRunning(false);
  };

  const handleSubmit = async () => {
    setSubmitting(true); setOutput('Submitting...');
    const res = await onSubmit(code, language);
    setOutput(`Status: ${res.status}\nPassed: ${res.passedTestCases}/${res.totalTestCases} test cases\n${res.output || ''}`);
    setOutputType(res.status === 'Accepted' ? 'success' : 'error');
    setSubmitting(false);
  };

  return (
    <div style={{ height: 'calc(100vh - 0px)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '12px 20px', background: '#fff', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="btn-outline" style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={onBack}>
          <ArrowLeft size={14} /> Back
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{problem.title}</span>
        <span className={`difficulty-badge ${problem.difficulty}`}>{problem.difficulty}</span>
      </div>
      <div className="coding-layout" style={{ flex: 1 }}>
        <div className="problem-panel">
          <div className="problem-title">{problem.title}</div>
          <span className={`difficulty-badge ${problem.difficulty}`}>{problem.difficulty}</span>
          <div className="problem-desc" style={{ marginTop: 12 }}>{problem.description}</div>
          {problem.examples?.map((ex, i) => (
            <div key={i} className="example-box">
              <div className="example-label">Example {i + 1}</div>
              <div className="example-code"><strong>Input:</strong> {ex.input}</div>
              <div className="example-code"><strong>Output:</strong> {ex.output}</div>
              {ex.explanation && <div className="example-code" style={{ color: '#64748B' }}><strong>Explanation:</strong> {ex.explanation}</div>}
            </div>
          ))}
        </div>
        <div className="editor-panel">
          <div className="editor-toolbar">
            <select className="lang-select" value={language} onChange={e => handleLangChange(e.target.value)}>
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
            </select>
            <button className="run-btn" onClick={handleRun} disabled={running} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <FileCode2 size={14} /> {running ? 'Running...' : 'Run'}
            </button>
            <button className="submit-btn" onClick={handleSubmit} disabled={submitting} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Upload size={14} /> {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            {/* Monaco Editor is rendered by CodingPractice — placeholder kept */}
          </div>
          <div className="output-panel">
            <div className="output-label">Output</div>
            <div style={{ marginBottom: 8 }}>
              <textarea style={{ width: '100%', background: '#2D2D2D', color: '#ccc', border: '1px solid #444', borderRadius: 6, padding: '6px 10px', fontSize: 12, fontFamily: 'monospace', resize: 'none' }}
                rows={2} placeholder="Custom input (optional)" value={input} onChange={e => setInput(e.target.value)} />
            </div>
            <div className={`output-text ${outputType}`}>{output || 'Click Run to execute your code'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ QUIZ LIST TAB ============
function QuizListTab({ quizzes, quizAttempts, onStart }) {
  return (
    <div className="lms-page">
      <div className="page-header">
        <div className="page-title">Quizzes</div>
        <div className="page-sub">Test your knowledge</div>
      </div>
      {quizzes.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><ClipboardCheck size={40} color="#CBD5E1" /></div>
          <p>No quizzes available yet.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {quizzes.map(q => {
            const attempt = quizAttempts.find(a => (a.quizId?._id || a.quizId) === q._id);
            return (
              <div key={q._id} className="card" style={{ cursor: 'pointer' }}>
                <div style={{ marginBottom: 10 }}><ClipboardCheck size={32} color="#8B5CF6" /></div>
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{q.title}</div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Clock size={12} /> {q.duration} min</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><FileText size={12} /> {q.questions?.length || 0} questions</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Star size={12} /> {q.totalMarks} marks</span>
                </div>
                {attempt ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, color: '#22C55E', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}>
                      <CheckCircle2 size={13} /> Score: {attempt.score}/{attempt.totalMarks}
                    </span>
                    <button className="btn-sm btn-outline" onClick={() => onStart(q._id)}>Retake</button>
                  </div>
                ) : (
                  <button className="btn-primary" style={{ width: '100%' }} onClick={() => onStart(q._id)}>Start Quiz</button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============ QUIZ ATTEMPT ============
function QuizAttempt({ quiz, onSubmit, onBack }) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [timeLeft, setTimeLeft] = useState(quiz.duration * 60);
  const [started] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timer); handleSubmit(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []); // eslint-disable-line

  const handleAnswer = (optIdx) => {
    setAnswers(prev => {
      const updated = [...prev];
      const existing = updated.findIndex(a => a.questionIndex === current);
      if (existing >= 0) updated[existing] = { questionIndex: current, selectedOption: optIdx };
      else updated.push({ questionIndex: current, selectedOption: optIdx });
      return updated;
    });
  };

  const handleSubmit = () => {
    const timeTaken = Math.round((Date.now() - started) / 1000);
    onSubmit(answers, timeTaken);
  };

  const q = quiz.questions[current];
  const selected = answers.find(a => a.questionIndex === current)?.selectedOption;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  return (
    <div className="lms-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <div className="page-title">{quiz.title}</div>
          <div className="quiz-progress-text">Question {current + 1} of {quiz.questions.length}</div>
        </div>
        <div className="quiz-timer">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</div>
      </div>
      <div className="progress-bar-wrap" style={{ marginBottom: 20 }}>
        <div className="progress-bar-fill" style={{ width: `${((current + 1) / quiz.questions.length) * 100}%` }} />
      </div>
      <div className="quiz-card">
        <div className="quiz-question">{current + 1}. {q.question}</div>
        <div className="quiz-options">
          {q.options.map((opt, i) => (
            <button key={i} className={`quiz-option ${selected === i ? 'selected' : ''}`} onClick={() => handleAnswer(i)}>{opt}</button>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
          <button className="btn-outline" style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => setCurrent(c => Math.max(0, c - 1))} disabled={current === 0}>
            <ArrowLeft size={14} /> Previous
          </button>
          {current < quiz.questions.length - 1
            ? <button className="btn-primary" onClick={() => setCurrent(c => c + 1)}>Next &rarr;</button>
            : <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={handleSubmit}>
              <Upload size={14} /> Submit Quiz
            </button>
          }
        </div>
      </div>
    </div>
  );
}

// ============ QUIZ RESULT ============
function QuizResult({ result, onBack }) {
  const pct = result.totalMarks > 0 ? Math.round((result.score / result.totalMarks) * 100) : 0;
  return (
    <div className="lms-page">
      <div className="page-header"><div className="page-title">Quiz Result</div></div>
      <div className="quiz-card" style={{ textAlign: 'center' }}>
        <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'center' }}>
          {pct >= 70
            ? <Trophy size={56} color="#22C55E" />
            : pct >= 40
              ? <Award size={56} color="#F59E0B" />
              : <BookOpen size={56} color="#EF4444" />
          }
        </div>
        <div style={{ fontSize: 36, fontWeight: 800, color: pct >= 70 ? '#22C55E' : pct >= 40 ? '#F59E0B' : '#EF4444' }}>{pct}%</div>
        <div style={{ fontSize: 18, color: '#64748B', marginBottom: 20 }}>Score: {result.score} / {result.totalMarks}</div>
        <div style={{ fontSize: 14, color: '#64748B', marginBottom: 24 }}>
          {pct >= 70 ? 'Excellent work! Keep it up!' : pct >= 40 ? 'Good effort! Review the topics and try again.' : 'Keep practicing! You can do better.'}
        </div>
        <button className="btn-primary" onClick={onBack}>Back to Quizzes</button>
      </div>
    </div>
  );
}
