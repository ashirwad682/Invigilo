import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import API from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import {
  FileText,
  Award,
  CheckCircle,
  Clock,
  Play,
  Download,
  User,
  Building2,
  BookOpen,
  ShieldCheck,
  Search,
  ExternalLink,
  Calendar,
  Layers,
  Sparkles,
  HelpCircle,
  AlertCircle,
  Check,
  Video,
  ArrowRight,
  TrendingUp,
  MessageSquare,
  Send,
  RotateCcw,
  XCircle,
  Eye
} from 'lucide-react';

const StudentDashboard = () => {
  const { user } = useContext(AuthContext);
  const socket = useContext(SocketContext);
  const location = useLocation();
  const navigate = useNavigate();

  const [stats, setStats] = useState({});
  const [upcomingTests, setUpcomingTests] = useState([]);
  const [results, setResults] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Live Chat Modal State for Terminated Attempts
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [activeAttemptForChat, setActiveAttemptForChat] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  // Detailed Result Review Modal State
  const [selectedResultModal, setSelectedResultModal] = useState(null);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('ALL');

  useEffect(() => {
    fetchStudentData();
  }, []);

  // Listen for socket events when Chat Modal is open
  useEffect(() => {
    if (!socket || !activeAttemptForChat) return;

    const isSameChatMessage = (x, m) => {
      if (x._id && m._id && String(x._id) === String(m._id)) return true;
      const sameSender = x.sender === m.sender && (x.senderRole || '') === (m.senderRole || '');
      const sameMessage = x.message?.trim() === m.message?.trim();
      const sameTime = !x.timestamp || !m.timestamp || x.timestamp === m.timestamp;

      if (!sameSender || !sameMessage || !sameTime) return false;
      if (x.image && m.image) return x.image === m.image;
      if (x.image || m.image) return false;
      return true;
    };

    const handleChat = (data) => {
      setChatMessages(prev => {
        const idx = prev.findIndex(m => isSameChatMessage(m, data));
        if (idx !== -1) {
          if (data.image && !prev[idx].image) {
            const copy = [...prev];
            copy[idx] = { ...copy[idx], image: data.image };
            return copy;
          }
          return prev;
        }
        return [...prev, data];
      });
    };

    const handleResume = (data) => {
      const match = (data.attemptId && (data.attemptId === activeAttemptForChat.attemptId || data.attemptId === activeAttemptForChat._id)) ||
                    (data._id && (data._id === activeAttemptForChat.attemptId || data._id === activeAttemptForChat._id));
      if (match) {
        alert('Faculty has authorized and reactivated your test session!');
        fetchStudentData();
        setChatModalOpen(false);
        navigate(`/student/exam/${data.attemptId || data._id}`);
      }
    };

    if (activeAttemptForChat.attemptId) {
      socket.on(`chat-${activeAttemptForChat.attemptId}`, handleChat);
      socket.on(`resume-exam-${activeAttemptForChat.attemptId}`, handleResume);
    }
    if (activeAttemptForChat._id) {
      socket.on(`chat-${activeAttemptForChat._id}`, handleChat);
      socket.on(`resume-exam-${activeAttemptForChat._id}`, handleResume);
    }
    socket.on('global-chat-message', handleChat);

    return () => {
      if (activeAttemptForChat.attemptId) {
        socket.off(`chat-${activeAttemptForChat.attemptId}`, handleChat);
        socket.off(`resume-exam-${activeAttemptForChat.attemptId}`, handleResume);
      }
      if (activeAttemptForChat._id) {
        socket.off(`chat-${activeAttemptForChat._id}`, handleChat);
        socket.off(`resume-exam-${activeAttemptForChat._id}`, handleResume);
      }
      socket.off('global-chat-message', handleChat);
    };
  }, [socket, activeAttemptForChat]);

  // Global Socket Listener for Session Resumed Event
  useEffect(() => {
    if (!socket) return;
    const handleResumedGlobal = () => {
      fetchStudentData();
    };
    socket.on('student-exam-resumed', handleResumedGlobal);
    return () => socket.off('student-exam-resumed', handleResumedGlobal);
  }, [socket]);

  // Automatic 3-second chat sync polling when chat modal is open
  useEffect(() => {
    if (!chatModalOpen || !activeAttemptForChat) return;
    const targetId = activeAttemptForChat.attemptId || activeAttemptForChat._id;
    if (!targetId) return;

    const isSameChatMessage = (x, m) => {
      if (x._id && m._id && String(x._id) === String(m._id)) return true;
      const sameSender = x.sender === m.sender && (x.senderRole || '') === (m.senderRole || '');
      const sameMessage = x.message?.trim() === m.message?.trim();
      const sameTime = !x.timestamp || !m.timestamp || x.timestamp === m.timestamp;

      if (!sameSender || !sameMessage || !sameTime) return false;
      if (x.image && m.image) return x.image === m.image;
      if (x.image || m.image) return false;
      return true;
    };

    const fetchChat = () => {
      API.get(`/proctoring/chat/${targetId}`)
        .then(res => {
          const dbMsgs = res.data?.chatMessages || [];
          if (dbMsgs.length > 0) {
            setChatMessages(prev => {
              let updated = [...prev];
              dbMsgs.forEach(m => {
                const idx = updated.findIndex(x => isSameChatMessage(x, m));
                if (idx !== -1) {
                  if (m.image && !updated[idx].image) {
                    updated[idx] = { ...updated[idx], image: m.image };
                  }
                } else {
                  updated.push(m);
                }
              });
              return updated;
            });
          }
        })
        .catch(() => null);
    };

    fetchChat();
    const interval = setInterval(fetchChat, 3000);
    return () => clearInterval(interval);
  }, [chatModalOpen, activeAttemptForChat]);

  const dashboardChatScrollRef = useRef(null);

  useEffect(() => {
    if (dashboardChatScrollRef.current) {
      dashboardChatScrollRef.current.scrollTop = dashboardChatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatModalOpen]);

  const fetchStudentData = async () => {
    try {
      setLoading(true);
      const [dashRes, certRes, resRes] = await Promise.all([
        API.get('/student/dashboard'),
        API.get('/certificates/student'),
        API.get('/results/student')
      ]);

      setStats(dashRes.data.stats || {});
      setUpcomingTests(dashRes.data.upcomingTests || []);
      setStudentProfile(dashRes.data.studentProfile || null);
      setResults(resRes.data.results || []);
      setCertificates(certRes.data.certificates || []);
    } catch (err) {
      console.error('[Student Data Error]', err);
    } finally {
      setLoading(false);
    }
  };

  // Open Chat Modal for Terminated Exam
  const handleOpenProctorChat = async (test) => {
    const targetAttemptId = test.attemptId || test._id;
    if (!targetAttemptId) {
      alert('No active session ID found for this examination.');
      return;
    }
    setActiveAttemptForChat(test);
    setChatModalOpen(true);

    if (socket) {
      socket.emit('join-room', { roomId: targetAttemptId, role: 'STUDENT', userName: user?.name || 'Candidate' });
    }

    try {
      const res = await API.get(`/proctoring/chat/${targetAttemptId}`);
      const fetchedMsgs = res.data?.chatMessages || [];
      if (fetchedMsgs.length > 0) {
        setChatMessages(prev => {
          let updated = [...prev];
          fetchedMsgs.forEach(m => {
            const exists = updated.some(x => x.sender === m.sender && x.senderRole === m.senderRole && x.message?.trim() === m.message?.trim());
            if (!exists) updated.push(m);
          });
          return updated;
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendDashboardChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !socket || !activeAttemptForChat) return;

    const msg = {
      attemptId: activeAttemptForChat.attemptId,
      sender: user?.name || 'Candidate',
      senderRole: 'STUDENT',
      message: chatInput,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    socket.emit('send-chat', msg);
    setChatMessages(prev => {
      const isDup = prev.some(m => m.sender === msg.sender && m.senderRole === msg.senderRole && m.message?.trim() === msg.message?.trim());
      return isDup ? prev : [...prev, msg];
    });
    setChatInput('');
  };

  // Determine active tab from URL path
  const currentPath = location.pathname;
  let activeTab = 'overview';
  if (currentPath.includes('/student/tests')) activeTab = 'tests';
  else if (currentPath.includes('/student/results')) activeTab = 'results';
  else if (currentPath.includes('/student/certificates')) activeTab = 'certificates';

  const handleTabChange = (tabKey, route) => {
    navigate(route);
  };

  // Filtered lists for specific section requirements
  // 1. Active Overview Tests: ONLY unsubmitted exams (ready to launch, in-progress, or scheduled)
  const activeOverviewTests = upcomingTests.filter(t => t.userStatus !== 'SUBMITTED' && t.userStatus !== 'AUTO_SUBMITTED');

  // 2. Completed / Attempted Exams: Exams submitted by candidate
  const completedOverviewTests = upcomingTests.filter(t => t.userStatus === 'SUBMITTED' || t.userStatus === 'AUTO_SUBMITTED');

  // 3. Upcoming Tests Tab: Unattempted scheduled tests matching search/subject filters
  const upcomingFutureTests = upcomingTests.filter(t => {
    const isUnattempted = t.userStatus !== 'SUBMITTED' && t.userStatus !== 'AUTO_SUBMITTED';
    const matchesSearch = t.testName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.subject?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = filterSubject === 'ALL' || t.subject === filterSubject;
    return isUnattempted && matchesSearch && matchesSubject;
  });

  const filteredResults = results.filter(r => {
    const name = r.testId?.testName || 'Examination';
    const sub = r.testId?.subject || '';
    return name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const filteredCertificates = certificates.filter(c => {
    return c.testTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.verificationId?.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const subjects = Array.from(new Set(upcomingTests.map(t => t.subject).filter(Boolean)));

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', padding: '2rem 3rem' }}>
      
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>

        {/* ── Top Executive Banner ─────────────────────────────────────────── */}
        <div className="glass-panel" style={{
          padding: '2.25rem 2.5rem',
          marginBottom: '2rem',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '20px',
          boxShadow: '0 8px 30px rgba(0,0,0,0.03)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Decorative Background Accent */}
          <div style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '320px',
            height: '100%',
            background: 'linear-gradient(135deg, rgba(99,102,241,0.06), rgba(16,185,129,0.06))',
            pointerEvents: 'none'
          }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem', position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
              
              {/* User Avatar */}
              <div style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1, #10b981)',
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                color: '#ffffff',
                fontSize: '1.8rem',
                fontWeight: '800',
                boxShadow: '0 8px 20px rgba(99,102,241,0.25)',
                overflow: 'hidden',
                flexShrink: 0
              }}>
                {user?.profilePhotoUrl ? (
                  <img src={user.profilePhotoUrl} alt="User Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  user?.name ? user.name.charAt(0).toUpperCase() : 'C'
                )}
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                  <span className="badge badge-active" style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', padding: '0.25rem 0.65rem', fontWeight: '800', fontSize: '0.725rem' }}>
                    CANDIDATE PORTAL
                  </span>
                  <span style={{ fontSize: '0.775rem', color: '#64748b', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ShieldCheck size={15} color="#10b981" /> AI Proctoring Session Active
                  </span>
                </div>

                <h1 style={{ fontSize: '1.85rem', fontWeight: '900', color: '#0f172a', letterSpacing: '-0.025em', margin: 0 }}>
                  Welcome back, {user?.name || 'Candidate'}
                </h1>
                
                <p style={{ fontSize: '0.875rem', color: '#475569', marginTop: '0.25rem', margin: 0, fontWeight: '500' }}>
                  Institute: <strong>{user?.collegeName || user?.instituteName || studentProfile?.collegeName || studentProfile?.instituteName || 'Global Institute of Technology'}</strong> &bull; Dept: <strong>{user?.department || studentProfile?.department || 'Computer Science & Engineering'}</strong>
                </p>
              </div>
            </div>

            {/* Candidate Credentials Card */}
            <div style={{ display: 'flex', gap: '1.25rem', background: '#f8fafc', padding: '1rem 1.5rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>CANDIDATE ID</div>
                <strong style={{ color: '#6366f1', fontFamily: 'monospace', fontSize: '1rem', fontWeight: '800' }}>
                  {user?.studentIdStr || user?.studentIdCode || 'N/A'}
                </strong>
              </div>

              <div style={{ width: '1px', background: '#cbd5e1' }} />

              <div>
                <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ACADEMIC TERM</div>
                <strong style={{ color: '#0f172a', fontSize: '0.95rem', fontWeight: '800' }}>
                  {user?.semester ? `Semester ${user.semester}` : 'N/A'} {user?.academicYear ? `(${user.academicYear})` : ''}
                </strong>
              </div>

              <div style={{ width: '1px', background: '#cbd5e1' }} />

              <div>
                <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>CUMULATIVE CGPA</div>
                <strong style={{ color: '#16a34a', fontSize: '0.95rem', fontWeight: '800' }}>
                  {user?.cgpa !== undefined && user?.cgpa !== null ? `${user.cgpa} / 10.0` : 'N/A'}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* ── Top Executive Section Navigation Tabs ─────────────────────────── */}
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          marginBottom: '2rem',
          background: '#ffffff',
          padding: '0.4rem',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 15px rgba(0,0,0,0.02)'
        }}>
          <button
            onClick={() => handleTabChange('overview', '/student/dashboard')}
            style={{
              flex: 1,
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              border: 'none',
              background: activeTab === 'overview' ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'transparent',
              color: activeTab === 'overview' ? '#ffffff' : '#475569',
              fontWeight: activeTab === 'overview' ? '800' : '600',
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justify: 'center',
              gap: '0.5rem',
              transition: 'all 0.18s ease',
              boxShadow: activeTab === 'overview' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none'
            }}
          >
            <Layers size={18} /> Overview Dashboard
          </button>

          <button
            onClick={() => handleTabChange('tests', '/student/tests')}
            style={{
              flex: 1,
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              border: 'none',
              background: activeTab === 'tests' ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'transparent',
              color: activeTab === 'tests' ? '#ffffff' : '#475569',
              fontWeight: activeTab === 'tests' ? '800' : '600',
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justify: 'center',
              gap: '0.5rem',
              transition: 'all 0.18s ease',
              boxShadow: activeTab === 'tests' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none'
            }}
          >
            <Clock size={18} /> Upcoming Tests ({activeOverviewTests.length})
          </button>

          <button
            onClick={() => handleTabChange('results', '/student/results')}
            style={{
              flex: 1,
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              border: 'none',
              background: activeTab === 'results' ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'transparent',
              color: activeTab === 'results' ? '#ffffff' : '#475569',
              fontWeight: activeTab === 'results' ? '800' : '600',
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justify: 'center',
              gap: '0.5rem',
              transition: 'all 0.18s ease',
              boxShadow: activeTab === 'results' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none'
            }}
          >
            <FileText size={18} /> Exam Results ({results.length})
          </button>

          <button
            onClick={() => handleTabChange('certificates', '/student/certificates')}
            style={{
              flex: 1,
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              border: 'none',
              background: activeTab === 'certificates' ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'transparent',
              color: activeTab === 'certificates' ? '#ffffff' : '#475569',
              fontWeight: activeTab === 'certificates' ? '800' : '600',
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justify: 'center',
              gap: '0.5rem',
              transition: 'all 0.18s ease',
              boxShadow: activeTab === 'certificates' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none'
            }}
          >
            <Award size={18} /> My Certificates ({certificates.length})
          </button>
        </div>

        {/* ── TAB CONTENT: OVERVIEW DASHBOARD ────────────────────────────────── */}
        {activeTab === 'overview' && (
          <>
            {/* Main Action Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
              
              {/* Active Proctored Test Banner */}
              <div className="glass-panel" style={{ padding: '2rem', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <Video size={22} color="#6366f1" />
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#0f172a' }}>Active & Ready Proctored Tests</h3>
                  </div>
                  <span className="badge badge-live" style={{ fontSize: '0.75rem', padding: '0.3rem 0.75rem', fontWeight: '800' }}>
                    LIVE READY
                  </span>
                </div>

                {activeOverviewTests.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {activeOverviewTests.map(test => {
                      const now = new Date();
                      const startDateObj = new Date(test.startDate);
                      const durationMs = (Number(test.durationMinutes) || 60) * 60000;
                      let endDateObj = test.endDate ? new Date(test.endDate) : new Date(startDateObj.getTime() + durationMs);
                      if (isNaN(endDateObj.getTime())) {
                        endDateObj = new Date(startDateObj.getTime() + durationMs);
                      }

                      const isPastEnd = now > endDateObj;
                      const isBeforeStart = now < startDateObj;

                      const isCompleted = test.userStatus === 'SUBMITTED' || test.userStatus === 'AUTO_SUBMITTED';
                      const isTerminated = test.userStatus === 'TERMINATED';
                      const isMissed = test.userStatus === 'MISSED' || (isPastEnd && !isCompleted && !isTerminated);
                      const isNotStartedYet = test.userStatus === 'NOT_STARTED_YET' || (isBeforeStart && !isCompleted && !isTerminated && !isMissed);
                      const isInProgress = test.userStatus === 'IN_PROGRESS';

                      return (
                        <div key={test._id} style={{
                          background: isTerminated ? '#fef2f2' : isCompleted ? '#f0fdf4' : isMissed ? '#fffbeb' : isNotStartedYet ? '#f8fafc' : 'linear-gradient(135deg, #ffffff, #f8fafc)',
                          border: isTerminated ? '1px solid #fca5a5' : isCompleted ? '1px solid #bbf7d0' : isMissed ? '1px solid #fef08a' : isNotStartedYet ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
                          borderRadius: '16px',
                          padding: '1.5rem',
                          display: 'flex',
                          justify: 'space-between',
                          alignItems: 'center',
                          transition: 'all 0.2s ease',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.02)'
                        }}>
                          <div style={{ flex: 1, paddingRight: '1.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                              <span style={{ background: '#eef2ff', color: '#6366f1', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #c7d2fe' }}>
                                {test.subject || 'Computer Science'}
                              </span>

                              {/* Dynamic Specific Status Badge */}
                              {isCompleted && (
                                <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #86efac', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                  <CheckCircle size={12} color="#16a34a" /> ATTEMPTED
                                </span>
                              )}
                              {isTerminated && (
                                <span style={{ background: '#fee2e2', color: '#dc2626', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #fca5a5' }}>
                                  🚫 TERMINATED BY SECURITY
                                </span>
                              )}
                              {isMissed && (
                                <span style={{ background: '#fef3c7', color: '#b45309', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #fcd34d' }}>
                                  ⚠️ TEST MISSED / EXPIRED
                                </span>
                              )}
                              {isNotStartedYet && (
                                <span style={{ background: '#eef2ff', color: '#4f46e5', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #c7d2fe' }}>
                                  ⏰ SCHEDULED (NOT OPEN YET)
                                </span>
                              )}
                              {isInProgress && (
                                <span style={{ background: '#eef2ff', color: '#4f46e5', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #c7d2fe' }}>
                                  ● IN PROGRESS
                                </span>
                              )}

                              <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600' }}>
                                Duration: {test.durationMinutes} Mins &bull; Total Marks: {test.totalMarks}
                              </span>
                            </div>
                            
                            <h4 style={{ fontSize: '1.2rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.4rem 0' }}>
                              {test.testName}
                            </h4>

                            {/* Specific Status Explanation Notice */}
                            <p style={{ fontSize: '0.825rem', color: isTerminated ? '#991b1b' : isMissed ? '#92400e' : isCompleted ? '#166534' : isNotStartedYet ? '#4338ca' : '#475569', margin: '0 0 0.5rem 0', fontWeight: '600' }}>
                              {isMissed 
                                ? `Missed Deadline: Examination window closed at ${endDateObj.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}. You did not start or submit this exam during the scheduled period.` 
                                : isNotStartedYet
                                ? `Scheduled Exam: Window opens at ${startDateObj.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}. Launch button will unlock automatically at start time.`
                                : test.statusReason || 'Active examination ready for AI proctored session.'}
                            </p>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.8rem', color: '#475569' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#4338ca', fontWeight: '700' }}>
                                <Calendar size={14} color="#6366f1" /> Start: {startDateObj.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                              </span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#059669', fontWeight: '700' }}>
                                <Clock size={14} color="#10b981" /> End: {endDateObj.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                              </span>
                            </div>
                          </div>

                          {/* Dynamic Action Trigger Button */}
                          <div>
                            {isTerminated ? (
                              <button
                                onClick={() => handleOpenProctorChat(test)}
                                className="btn btn-secondary"
                                style={{
                                  padding: '0.75rem 1.25rem',
                                  fontWeight: '800',
                                  fontSize: '0.85rem',
                                  borderRadius: '12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  border: '1px solid #fca5a5',
                                  background: '#ffffff',
                                  color: '#dc2626'
                                }}
                              >
                                <MessageSquare size={16} /> Chat to Reactivate
                              </button>
                            ) : isCompleted ? (
                              <button
                                disabled
                                style={{
                                  padding: '0.75rem 1.35rem',
                                  fontWeight: '800',
                                  fontSize: '0.85rem',
                                  borderRadius: '12px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem',
                                  background: '#dcfce7',
                                  color: '#15803d',
                                  border: '1px solid #86efac',
                                  cursor: 'not-allowed',
                                  opacity: 0.95
                                }}
                              >
                                <CheckCircle size={16} color="#16a34a" /> Attempted
                              </button>
                            ) : isMissed ? (
                              <span className="badge badge-pending" style={{ padding: '0.65rem 1.25rem', fontSize: '0.85rem', fontWeight: '800', background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
                                Test Missed (Window Closed)
                              </span>
                            ) : isNotStartedYet ? (
                              <button
                                disabled
                                className="btn btn-secondary"
                                style={{
                                  padding: '0.75rem 1.25rem',
                                  fontWeight: '800',
                                  fontSize: '0.85rem',
                                  borderRadius: '12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  opacity: 0.75,
                                  cursor: 'not-allowed'
                                }}
                              >
                                <Clock size={16} /> Window Not Open Yet
                              </button>
                            ) : (
                              <button
                                onClick={() => navigate(`/student/exam-check/${test._id}`)}
                                className="btn btn-primary"
                                style={{
                                  padding: '0.85rem 1.75rem',
                                  fontWeight: '800',
                                  fontSize: '0.9rem',
                                  borderRadius: '12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  background: isInProgress ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #6366f1, #4f46e5)',
                                  boxShadow: isInProgress ? '0 6px 20px rgba(16,185,129,0.3)' : '0 6px 20px rgba(99,102,241,0.3)'
                                }}
                              >
                                <Play size={18} /> {isInProgress ? '🔄 Resume Examination' : '🚀 Launch Examination'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', background: '#f8fafc', borderRadius: '14px', border: '1px border-dashed #cbd5e1' }}>
                    <Clock size={36} color="#94a3b8" style={{ marginBottom: '0.75rem' }} />
                    <h4 style={{ fontSize: '1.05rem', fontWeight: '700', color: '#0f172a', margin: '0 0 0.25rem 0' }}>No Active Proctored Examinations</h4>
                    <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0 }}>You are up to date! Check back when your instructor schedules a new proctored exam.</p>
                  </div>
                )}

                {/* Completed & Attempted Examinations Section */}
                {completedOverviewTests.length > 0 && (
                  <div className="glass-panel" style={{ padding: '1.75rem', marginTop: '1.75rem', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <CheckCircle size={22} color="#10b981" />
                        <h3 style={{ fontSize: '1.15rem', fontWeight: '800', margin: 0, color: '#0f172a' }}>Attempted & Completed Examinations</h3>
                      </div>
                      <span className="badge" style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', fontSize: '0.725rem', padding: '0.25rem 0.65rem', fontWeight: '800' }}>
                        ✓ SUBMITTED
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {completedOverviewTests.map(test => (
                        <div key={test._id} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '14px', padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                              <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.725rem', fontWeight: '800', padding: '0.2rem 0.6rem', borderRadius: '6px', border: '1px solid #86efac' }}>
                                {test.subject || 'Examination'}
                              </span>
                              <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.725rem', fontWeight: '800', padding: '0.2rem 0.6rem', borderRadius: '6px', border: '1px solid #86efac', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                <CheckCircle size={12} color="#16a34a" /> ATTEMPTED
                              </span>
                            </div>
                            <h4 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.25rem 0' }}>{test.testName}</h4>
                            <p style={{ fontSize: '0.8rem', color: '#166534', margin: 0, fontWeight: '600' }}>
                              Successfully completed and submitted by candidate. Official scorecard available under Exam Results tab.
                            </p>
                          </div>
                          <button
                            onClick={() => handleTabChange('results', '/student/results')}
                            className="btn btn-secondary"
                            style={{ padding: '0.65rem 1.15rem', fontWeight: '800', fontSize: '0.825rem', borderRadius: '10px', background: '#ffffff', color: '#166534', border: '1px solid #86efac' }}
                          >
                            View Exam Scorecard →
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar Recent Activity Card */}
              <div className="glass-panel" style={{ padding: '1.75rem', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <TrendingUp size={18} color="#10b981" /> System Status & Alerts
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ padding: '1rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px' }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#166534', marginBottom: '0.2rem' }}>
                      Webcam & Screen Security Ready
                    </div>
                    <div style={{ fontSize: '0.775rem', color: '#15803d' }}>
                      Screen capture and tab switch monitoring are active for secure exam sessions.
                    </div>
                  </div>

                  <div style={{ padding: '1rem', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '12px' }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0369a1', marginBottom: '0.2rem' }}>
                      Verified Results Policy
                    </div>
                    <div style={{ fontSize: '0.775rem', color: '#0284c7' }}>
                      Exam results are evaluated by faculty before being published to your portal.
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </>
        )}

        {/* ── TAB CONTENT: UPCOMING TESTS ───────────────────────────────────── */}
        {activeTab === 'tests' && (
          <div className="glass-panel" style={{ padding: '2rem', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0' }}>
            
            {/* Search Bar & Filters */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>Available Examinations</h3>

              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <div style={{ position: 'relative', width: '280px' }}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search tests or subjects..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    style={{ paddingLeft: '2.4rem', fontSize: '0.85rem' }}
                  />
                </div>

                {subjects.length > 0 && (
                  <select
                    className="form-input"
                    value={filterSubject}
                    onChange={e => setFilterSubject(e.target.value)}
                    style={{ fontSize: '0.85rem', width: '180px' }}
                  >
                    <option value="ALL">All Subjects</option>
                    {subjects.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Test Cards Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
              {upcomingFutureTests.length > 0 ? (
                upcomingFutureTests.map(test => {
                  const startDateObj = new Date(test.startDate);

                  return (
                    <div key={test._id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                          <span style={{ background: '#eef2ff', color: '#6366f1', fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.65rem', borderRadius: '6px' }}>
                            {test.subject}
                          </span>
                          <span className="badge badge-scheduled" style={{ fontSize: '0.725rem', background: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe' }}>
                            ⏰ SCHEDULED (FUTURE)
                          </span>
                        </div>

                        <h4 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.5rem 0' }}>
                          {test.testName}
                        </h4>

                        <p style={{ fontSize: '0.825rem', color: '#4338ca', marginBottom: '1rem', fontWeight: '600' }}>
                          Scheduled Exam: Window opens on {startDateObj.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.
                        </p>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', background: '#f8fafc', padding: '0.75rem', borderRadius: '10px', fontSize: '0.8rem', marginBottom: '1.25rem' }}>
                          <div>
                            <span style={{ color: '#94a3b8', fontSize: '0.7rem', display: 'block' }}>DURATION</span>
                            <strong style={{ color: '#0f172a' }}>{test.durationMinutes} Mins</strong>
                          </div>
                          <div>
                            <span style={{ color: '#94a3b8', fontSize: '0.7rem', display: 'block' }}>TOTAL MARKS</span>
                            <strong style={{ color: '#0f172a' }}>{test.totalMarks} Marks</strong>
                          </div>
                        </div>
                      </div>

                      <button
                        disabled
                        className="btn btn-secondary"
                        style={{ width: '100%', justifyContent: 'center', fontWeight: '800', padding: '0.7rem', borderRadius: '10px', opacity: 0.8, cursor: 'not-allowed' }}
                      >
                        <Clock size={16} /> Window Opens on {startDateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </button>
                    </div>
                  );
                })
              ) : (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '4rem 2rem', background: '#f8fafc', borderRadius: '14px', border: '1px border-dashed #cbd5e1' }}>
                  <Clock size={40} color="#94a3b8" style={{ marginBottom: '1rem' }} />
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.35rem 0' }}>No Future Scheduled Examinations</h4>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>All active and live examinations are displayed on your Overview Dashboard.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB CONTENT: EXAM RESULTS ─────────────────────────────────────── */}
        {activeTab === 'results' && (
          <div className="glass-panel" style={{ padding: '2rem', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>Verified Exam Results</h3>
              <div style={{ position: 'relative', width: '280px' }}>
                <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search scorecards..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  style={{ paddingLeft: '2.4rem', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            {filteredResults.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '1.5rem' }}>
                {filteredResults.map(res => {
                  const isPublished = res.status === 'RESULT_PUBLISHED' || res.published === true;
                  return (
                    <div key={res._id} style={{ background: '#ffffff', border: `1px solid ${isPublished ? '#e2e8f0' : '#fde68a'}`, borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', position: 'relative' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <span style={{ fontSize: '0.775rem', fontWeight: '800', color: '#6366f1', background: '#eef2ff', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                          {res.testId?.subject || 'Proctored Exam'}
                        </span>
                        {isPublished ? (
                          <span className="badge badge-active" style={{ background: '#dcfce7', color: '#16a34a', fontWeight: '800', fontSize: '0.75rem' }}>
                            ✓ RESULT_PUBLISHED
                          </span>
                        ) : (
                          <span className="badge badge-scheduled" style={{ background: '#fef3c7', color: '#d97706', fontWeight: '800', fontSize: '0.75rem' }}>
                            ⏳ RESULT_PENDING_REVIEW
                          </span>
                        )}
                      </div>

                      <h4 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.35rem 0' }}>
                        {res.testName || res.testId?.testName || 'Proctored Examination'}
                      </h4>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '1rem' }}>
                        Attempt ID: <code>{res.attemptId}</code> · {new Date(res.createdAt).toLocaleDateString([], { dateStyle: 'medium' })}
                      </div>

                      {/* Case 1: Result Under Review */}
                      {!isPublished ? (
                        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: '12px', padding: '1rem', color: '#92400e' }}>
                          <div style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Clock size={16} color="#d97706" /> Result Under Review
                          </div>
                          <p style={{ fontSize: '0.825rem', margin: 0, lineHeight: 1.4, color: '#78350f' }}>
                            Your test has been submitted successfully. Your result will be available after faculty review and publication.
                          </p>
                        </div>
                      ) : (
                        /* Case 2: Result Published */
                        <div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', background: '#f8fafc', padding: '0.85rem', borderRadius: '12px', textAlign: 'center', marginBottom: '1rem', border: '1px solid #e2e8f0' }}>
                            <div>
                              <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: '700' }}>MARKS OBTAINED</div>
                              <div style={{ fontSize: '1.1rem', fontWeight: '900', color: res.passed ? '#16a34a' : '#dc2626' }}>
                                {res.marksObtained ?? res.score} / {res.totalMarks}
                              </div>
                            </div>
                            <div>
                              <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: '700' }}>PERCENTAGE</div>
                              <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0f172a' }}>{res.percentage}%</div>
                            </div>
                            <div>
                              <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: '700' }}>GRADE</div>
                              <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#6366f1' }}>{res.grade || 'N/A'}</div>
                            </div>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem', background: '#ffffff', padding: '0.6rem', borderRadius: '8px', border: '1px solid #f1f5f9', textAlign: 'center', fontSize: '0.75rem', marginBottom: '1rem' }}>
                            <div>
                              <span style={{ color: '#64748b', display: 'block', fontSize: '0.65rem' }}>TOTAL</span>
                              <strong>{res.totalQuestions || res.answerDetails?.length || 'N/A'} Qs</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748b', display: 'block', fontSize: '0.65rem' }}>ATTEMPTED</span>
                              <strong>{res.attemptedQuestions ?? 'N/A'}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#16a34a', display: 'block', fontSize: '0.65rem' }}>CORRECT</span>
                              <strong style={{ color: '#16a34a' }}>{res.correctAnswers ?? 'N/A'}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#dc2626', display: 'block', fontSize: '0.65rem' }}>INCORRECT</span>
                              <strong style={{ color: '#dc2626' }}>{res.incorrectAnswers ?? 'N/A'}</strong>
                            </div>
                          </div>

                          {res.facultyReviewNote && (
                            <div style={{ fontSize: '0.78rem', background: '#f0fdf4', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #bbf7d0', color: '#166534', marginBottom: '1rem' }}>
                              <strong>Faculty Note:</strong> {res.facultyReviewNote}
                            </div>
                          )}

                          {res.answerDetails && res.answerDetails.length > 0 && (
                            <button
                              onClick={() => setSelectedResultModal(res)}
                              className="btn btn-secondary"
                              style={{ width: '100%', justifyContent: 'center', padding: '0.5rem', fontSize: '0.8rem', fontWeight: '700' }}
                            >
                              <Eye size={15} /> View Detailed Answer Evaluation
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#f8fafc', borderRadius: '14px', border: '1px border-dashed #cbd5e1' }}>
                <FileText size={40} color="#94a3b8" style={{ marginBottom: '1rem' }} />
                <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.35rem 0' }}>No Exam Results Found</h4>
                <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>Once you complete a scheduled examination, your submission will appear here for faculty review and publication.</p>
              </div>
            )}
          </div>
        )}

        {/* ── TAB CONTENT: CERTIFICATES ─────────────────────────────────────── */}
        {activeTab === 'certificates' && (
          <div className="glass-panel" style={{ padding: '2rem', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>My Earned Certificates</h3>
              <div style={{ position: 'relative', width: '280px' }}>
                <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search certificates..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  style={{ paddingLeft: '2.4rem', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            {filteredCertificates.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.5rem' }}>
                {filteredCertificates.map(cert => (
                  <div key={cert._id} style={{ background: 'linear-gradient(135deg, #ffffff, #f8fafc)', border: '1px solid #d4af37', borderRadius: '18px', padding: '1.75rem', boxShadow: '0 8px 25px rgba(212, 175, 55, 0.12)', position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1rem' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'linear-gradient(135deg, #d4af37, #fef08a)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(212, 175, 55, 0.3)' }}>
                        <Award size={26} color="#78350f" />
                      </div>
                      <div>
                        <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#15803d', background: '#dcfce7', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid #86efac' }}>
                          ✓ ACCREDITED CREDENTIAL
                        </span>
                        <h4 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0f172a', margin: '0.2rem 0 0 0' }}>{cert.testTitle || 'Certification Exam'}</h4>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Issued: {new Date(cert.issueDate).toLocaleDateString([], { dateStyle: 'medium' })}</span>
                      </div>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '10px', fontSize: '0.825rem', fontFamily: 'monospace', color: '#4f46e5', fontWeight: '700', marginBottom: '1.25rem', border: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>ID: {cert.verificationId}</span>
                      <span style={{ color: '#16a34a', fontWeight: '800', fontSize: '0.775rem' }}>{cert.percentage}% Score</span>
                    </div>

                    <button
                      onClick={() => navigate(`/verify/certificate/${cert.verificationId}`)}
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center', fontWeight: '800', fontSize: '0.875rem', background: 'linear-gradient(135deg, #6366f1, #4f46e5)', padding: '0.75rem', borderRadius: '12px', boxShadow: '0 4px 14px rgba(99,102,241,0.3)' }}
                    >
                      <ExternalLink size={16} /> View Official Accredited Certificate →
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#f8fafc', borderRadius: '14px', border: '1px border-dashed #cbd5e1' }}>
                <Award size={40} color="#94a3b8" style={{ marginBottom: '1rem' }} />
                <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.35rem 0' }}>No Earned Certificates Found</h4>
                <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>Complete scheduled examinations to earn accredited credentials.</p>
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── LIVE PROCTOR CHAT MODAL FOR TERMINATED ATTEMPTS ────────────────── */}
      <Modal isOpen={chatModalOpen} onClose={() => setChatModalOpen(false)} title={`Live Proctor Coordination — ${activeAttemptForChat?.testName}`}>
        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '10px', padding: '0.85rem', marginBottom: '1rem', fontSize: '0.8rem', color: '#991b1b' }}>
          <strong>Termination Reason:</strong> {activeAttemptForChat?.statusReason || 'Exam session locked due to security policy violations.'}
          <div style={{ marginTop: '0.25rem', color: '#7f1d1d' }}>
            Send a message to your Faculty Proctor below requesting to deactivate termination and resume your test.
          </div>
        </div>

        <div ref={dashboardChatScrollRef} style={{ maxHeight: '420px', minHeight: '260px', overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px', background: '#f8fafc', padding: '0.85rem', marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {chatMessages.length > 0 ? (
            chatMessages.map((msg, idx) => {
              const isFaculty = String(msg.senderRole || '').toUpperCase() === 'FACULTY' || String(msg.senderRole || '').toUpperCase() === 'PROCTOR';
              return (
                <div
                  key={idx}
                  style={{
                    alignSelf: isFaculty ? 'flex-start' : 'flex-end',
                    background: isFaculty ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' : 'linear-gradient(135deg, #6366f1, #4f46e5)',
                    color: isFaculty ? '#0f172a' : '#ffffff',
                    border: `1.5px solid ${isFaculty ? '#4ade80' : '#4f46e5'}`,
                    padding: '0.65rem 0.9rem',
                    borderRadius: isFaculty ? '14px 14px 14px 2px' : '14px 14px 2px 14px',
                    maxWidth: '85%',
                    fontSize: '0.825rem',
                    boxShadow: isFaculty ? '0 3px 10px rgba(22, 163, 74, 0.15)' : '0 2px 8px rgba(99,102,241,0.15)'
                  }}
                >
                  {isFaculty ? (
                    <div style={{ background: '#16a34a', color: '#ffffff', padding: '0.15rem 0.5rem', borderRadius: '5px', fontSize: '0.65rem', fontWeight: '900', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.35rem', boxShadow: '0 2px 6px rgba(22,163,74,0.25)' }}>
                      👨‍🏫 OFFICIAL FACULTY PROCTOR — {msg.sender || 'Faculty'} · {msg.timestamp}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.65rem', color: '#e0e7ff', fontWeight: '800', marginBottom: '0.2rem', textAlign: 'right' }}>
                      👤 {msg.sender || 'Candidate'} (STUDENT) · {msg.timestamp}
                    </div>
                  )}
                  <div style={{ lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontWeight: '600' }}>
                    {msg.message}
                  </div>
                  {msg.image && (
                    <div style={{ marginTop: '0.5rem', borderRadius: '10px', overflow: 'hidden', border: '1px solid #fca5a5', background: '#0f172a' }}>
                      <div style={{ background: '#dc2626', color: '#ffffff', fontSize: '0.65rem', padding: '0.2rem 0.5rem', fontWeight: '800' }}>
                        📸 PROCTORING SECURITY EVIDENCE SNAPSHOT ATTACHED
                      </div>
                      <img src={msg.image} alt="Proctoring Evidence" style={{ width: '100%', display: 'block', maxHeight: '240px', minHeight: '130px', objectFit: 'contain', background: '#0f172a' }} />
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem', marginTop: '3.5rem' }}>
              No messages sent yet. Message your proctor below to request session reactivation.
            </div>
          )}
        </div>

        <form onSubmit={handleSendDashboardChat} style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Explain issue to faculty proctor..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
          />
        </form>
      </Modal>

      {/* ── DETAILED ANSWER EVALUATION MODAL FOR PUBLISHED RESULTS ───────────── */}
      <Modal isOpen={!!selectedResultModal} onClose={() => setSelectedResultModal(null)} title={`Exam Evaluation Record — ${selectedResultModal?.testName || 'Result'}`}>
        {selectedResultModal && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', background: '#f8fafc', padding: '0.85rem', borderRadius: '10px', marginBottom: '1rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <div>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>MARKS OBTAINED</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: selectedResultModal.passed ? '#16a34a' : '#dc2626' }}>
                  {selectedResultModal.marksObtained ?? selectedResultModal.score} / {selectedResultModal.totalMarks}
                </span>
              </div>
              <div>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>PERCENTAGE</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a' }}>{selectedResultModal.percentage}%</span>
              </div>
              <div>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>GRADE</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: '#6366f1' }}>{selectedResultModal.grade || 'N/A'}</span>
              </div>
            </div>

            {selectedResultModal.facultyReviewNote && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem', borderRadius: '8px', color: '#166534', fontSize: '0.825rem', marginBottom: '1rem' }}>
                <strong>Faculty Remarks:</strong> {selectedResultModal.facultyReviewNote}
              </div>
            )}

            <h4 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '0.75rem', color: '#0f172a' }}>
              Question-by-Question Evaluation Breakdown
            </h4>

            <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingRight: '0.35rem' }}>
              {selectedResultModal.answerDetails?.map((ans, idx) => {
                const isCorr = ans.answerStatus === 'CORRECT' || ans.isCorrect;
                const isUnans = ans.answerStatus === 'UNANSWERED' || ans.studentAnswer === '(Not Answered)';
                return (
                  <div key={idx} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.85rem', background: isCorr ? '#f0fdf4' : isUnans ? '#f8fafc' : '#fef2f2' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.825rem', fontWeight: '700' }}>
                      <span>Q{idx + 1}. {ans.questionText}</span>
                      <span style={{ color: isCorr ? '#16a34a' : '#dc2626' }}>
                        {ans.marksObtained ?? ans.marksAwarded} / {ans.questionMarks || ans.maxMarks || 2} Marks
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.78rem', background: '#ffffff', padding: '0.6rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <div>
                        <span style={{ color: '#64748b', display: 'block' }}>Your Submitted Answer:</span>
                        <strong style={{ color: isCorr ? '#16a34a' : isUnans ? '#64748b' : '#dc2626' }}>
                          {ans.studentAnswer || '(Not Answered)'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', display: 'block' }}>Correct Answer:</span>
                        <strong style={{ color: '#0284c7' }}>
                          {ans.correctAnswer}
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
};

export default StudentDashboard;
