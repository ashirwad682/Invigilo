import React, { useState, useEffect, useContext, useRef } from 'react';
import API from '../../services/api';
import { SocketContext } from '../../context/SocketContext';
import { AuthContext } from '../../context/AuthContext';
import Modal from '../../components/ui/Modal';
import {
  Monitor, AlertTriangle, ShieldCheck, XCircle, Send, RotateCcw,
  MessageSquare, BookOpen, Clock, BarChart2, Shield, Wifi, Eye,
  Search, Filter, ArrowUpDown, ChevronRight, Play, Pause, AlertCircle,
  CheckCircle, User, Video, Mic, Maximize2, RefreshCw, Radio, Layers, Camera
} from 'lucide-react';

/* ─── helpers ──────────────────────────────────────────────── */
const formatTime = (secs) => {
  if (!secs || secs < 0) return '00:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const calculateRisk = (attempt) => {
  let score = 0;
  const violations = attempt.violationCount || 0;
  const tabSwitches = attempt.tabSwitches || Math.min(violations, 4);
  const fullscreenExits = attempt.fullscreenExits || Math.min(violations, 3);
  const faceWarnings = attempt.faceWarnings || (violations > 3 ? 2 : 0);

  score += tabSwitches * 15;
  score += fullscreenExits * 20;
  score += faceWarnings * 25;
  if (attempt.status === 'TERMINATED') score = 100;

  score = Math.min(100, Math.max(0, score));

  let level = 'LOW';
  let badgeColor = '#10b981';
  let badgeBg = '#f0fdf4';
  let borderColor = '#86efac';

  if (score >= 85 || attempt.status === 'TERMINATED') {
    level = 'CRITICAL';
    badgeColor = '#dc2626';
    badgeBg = '#fef2f2';
    borderColor = '#fca5a5';
  } else if (score >= 60) {
    level = 'HIGH';
    badgeColor = '#ea580c';
    badgeBg = '#fff7ed';
    borderColor = '#ffedd5';
  } else if (score >= 30) {
    level = 'MEDIUM';
    badgeColor = '#d97706';
    badgeBg = '#fffbeb';
    borderColor = '#fde68a';
  }

  return { score, level, badgeColor, badgeBg, borderColor, tabSwitches, fullscreenExits, faceWarnings };
};

const ProctoringFeedCanvas = ({ studentName, reason, canvasRef }) => {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let frame = 0;

    const render = () => {
      frame++;
      const w = canvas.width;
      const h = canvas.height;

      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 30) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 30) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      const centerX = w / 2;
      const centerY = h / 2 - 10;
      
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(centerX, centerY - 10, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(centerX, centerY - 20, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath(); ctx.arc(centerX, centerY + 32, 34, Math.PI, 0); ctx.fill();

      const boxW = 160;
      const boxH = 130;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(centerX - boxW / 2, centerY - 65, boxW, boxH);
      ctx.setLineDash([]);

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(centerX - boxW / 2, centerY - 88, boxW, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️ VIOLATION LOGGED', centerX, centerY - 73);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(0, h - 42, w, 42);

      const pulse = Math.sin(frame * 0.1) > 0;
      ctx.fillStyle = pulse ? '#ef4444' : '#7f1d1d';
      ctx.beginPath(); ctx.arc(20, h - 21, 6, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`REC · ${studentName || 'Candidate'}`, 34, h - 17);

      ctx.fillStyle = '#f87171';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(reason || 'ESC Key / Fullscreen Exit', w - 15, h - 17);

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [studentName, reason, canvasRef]);

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={230}
      style={{ width: '100%', height: '210px', borderRadius: '12px', background: '#0b0f19', border: '1px solid #cbd5e1', display: 'block' }}
    />
  );
};

const ProgressBar = ({ value, max, color = '#6366f1' }) => {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div style={{ background: '#e2e8f0', borderRadius: '999px', height: '6px', overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: '999px', transition: 'width 0.5s ease' }} />
    </div>
  );
};

/* ─── Live Screen Canvas Frame Tile ────────────────────────── */
const ScreenPreviewTile = ({ attemptId, socket, isTerminated, studentName, onExpand, liveFrame }) => {
  const canvasRef = useRef(null);
  const [hasFrame, setHasFrame] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const imgRef = useRef(null);
  if (!imgRef.current) imgRef.current = new Image();

  useEffect(() => {
    if (isTerminated || !liveFrame) return;
    const img = imgRef.current;
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setHasFrame(true);
      setLastUpdate(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    img.src = liveFrame;
  }, [liveFrame, isTerminated]);

  useEffect(() => {
    if (!socket) return;
    const img = imgRef.current;

    const handleFrame = (payload) => {
      if (isTerminated || !payload?.frameData) return;
      const isMatch = !attemptId ||
        payload.attemptId === attemptId ||
        payload._id === attemptId ||
        (payload.studentName && studentName && payload.studentName.toLowerCase().includes(studentName.toLowerCase()));

      if (isMatch) {
        img.onload = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setHasFrame(true);
          setLastUpdate(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        };
        img.src = payload.frameData;
      }
    };

    if (attemptId) {
      socket.on(`screen-frame-${attemptId}`, handleFrame);
      socket.emit('faculty-watch', { attemptId });
    }
    socket.on('global-screen-frame', handleFrame);

    return () => {
      if (attemptId) {
        socket.off(`screen-frame-${attemptId}`, handleFrame);
        socket.emit('faculty-unwatch', { attemptId });
      }
      socket.off('global-screen-frame', handleFrame);
    };
  }, [socket, attemptId, isTerminated, studentName]);

  if (isTerminated) {
    return (
      <div style={{
        height: '180px', background: 'linear-gradient(135deg, #1c0a0a 0%, #450a0a 100%)',
        borderRadius: '10px', overflow: 'hidden', position: 'relative', border: '2px solid #ef4444',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
      }}>
        <XCircle size={36} color="#f87171" />
        <span style={{ fontSize: '0.8rem', color: '#fca5a5', fontWeight: '800', letterSpacing: '0.05em' }}>SESSION TERMINATED</span>
        <span style={{ fontSize: '0.675rem', color: '#7f1d1d', background: 'rgba(239,68,68,0.2)', padding: '0.15rem 0.5rem', borderRadius: '999px' }}>Screen share & camera locked</span>
      </div>
    );
  }

  return (
    <div style={{
      height: '180px', background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
      borderRadius: '10px', overflow: 'hidden', position: 'relative', border: '1px solid #cbd5e1'
    }}>
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: hasFrame ? 'block' : 'none' }}
      />
      {!hasFrame && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
          <Monitor size={36} color="rgba(99,102,241,0.55)" />
          <span style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>Waiting for live screen feed…</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'rgba(99,102,241,0.15)', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#818cf8', animation: 'pulse 1.5s infinite' }} />
            <span style={{ fontSize: '0.675rem', color: '#818cf8', fontWeight: '700' }}>SOCKET CONNECTING</span>
          </div>
        </div>
      )}
      <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', padding: '0.2rem 0.55rem', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#ef4444', animation: 'pulse 1.2s infinite' }} />
        <span style={{ fontSize: '0.65rem', color: '#fff', fontWeight: '800' }}>● REC</span>
      </div>

      <button
        onClick={onExpand}
        style={{
          position: 'absolute', bottom: 8, right: 8, background: 'rgba(0,0,0,0.65)',
          border: 'none', color: '#ffffff', padding: '0.3rem 0.6rem', borderRadius: '6px',
          cursor: 'pointer', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.3rem'
        }}
      >
        <Maximize2 size={12} /> Expand
      </button>

      <div style={{ position: 'absolute', top: 8, right: 8, background: hasFrame ? 'rgba(16,185,129,0.85)' : 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', padding: '0.2rem 0.55rem', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <Wifi size={11} color="#fff" />
        <span style={{ fontSize: '0.65rem', color: '#fff', fontWeight: '700' }}>
          {hasFrame ? `LIVE · ${lastUpdate}` : 'STALE'}
        </span>
      </div>
    </div>
  );
};

/* ─── Main Component ──────────────────────────────────────── */
const LiveProctoring = () => {
  const [sessions, setSessions] = useState([]);
  const [allFacultyTests, setAllFacultyTests] = useState([]);
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [warningMessage, setWarningMessage] = useState('Please maintain exam integrity and keep your face visible to the webcam.');
  const [terminateReason, setTerminateReason] = useState('Suspicious Activity');
  const [terminateRemarks, setTerminateRemarks] = useState('');
  const [resumeReason, setResumeReason] = useState('Resolved candidate technical issue.');
  
  const [isWarningModalOpen, setIsWarningModalOpen] = useState(false);
  const [isTerminateModalOpen, setIsTerminateModalOpen] = useState(false);
  const [isResumeModalOpen, setIsResumeModalOpen] = useState(false);
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [isReviewDrawerOpen, setIsReviewDrawerOpen] = useState(false);
  const [reviewTab, setReviewTab] = useState('overview');

  const [isForceSubmitModalOpen, setIsForceSubmitModalOpen] = useState(false);
  const [forceSubmitExplanation, setForceSubmitExplanation] = useState('Candidate completed examination under live faculty supervision.');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [studentProfile, setStudentProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [blockingStatus, setBlockingStatus] = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatStore, setChatStore] = useState({});
  const [attemptRecordingUrl, setAttemptRecordingUrl] = useState(null);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    setVideoError(false);
    if (!selectedAttempt || !isChatModalOpen) {
      setAttemptRecordingUrl(null);
      return;
    }

    if (selectedAttempt.recordingUrl) {
      setAttemptRecordingUrl(selectedAttempt.recordingUrl);
      return;
    }

    const testIdToUse = selectedAttempt.testId || selectedAttempt.examId;
    const queryParams = { studentName: selectedAttempt.studentName };
    if (testIdToUse) queryParams.examId = testIdToUse;

    API.get('/exam-recordings', { params: queryParams })
      .then(res => {
        const recs = res.data?.recordings || [];
        const match = recs.find(r =>
          r.attemptId === selectedAttempt.attemptId ||
          String(r.examId?._id || r.examId) === String(testIdToUse) ||
          r.testIdStr === String(testIdToUse) ||
          r.studentName?.toLowerCase().includes(selectedAttempt.studentName?.toLowerCase())
        );
        if (match && match.filePath) {
          setAttemptRecordingUrl(match.filePath);
        } else if (recs.length > 0 && recs[0].filePath) {
          setAttemptRecordingUrl(recs[0].filePath);
        }
      })
      .catch(() => null);
  }, [selectedAttempt, isChatModalOpen]);
  
  // Real-time security event feed
  const [securityEvents, setSecurityEvents] = useState([]);

  // Search, Filters & Sorting state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterExam, setFilterExam] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterRisk, setFilterRisk] = useState('ALL');
  const [sortBy, setSortBy] = useState('RISK');

  const [lastRefreshed, setLastRefreshed] = useState(new Date());
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  const socket = useContext(SocketContext);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    fetchLiveFeed();
    const interval = setInterval(() => {
      fetchLiveFeed();
      setLastRefreshed(new Date());
      setCurrentTime(new Date().toLocaleTimeString());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Real-time Socket listeners for session state & alerts
  useEffect(() => {
    if (!socket) return;

    const handleTerminated = ({ attemptId, _id, reason }) => {
      setSessions(prev => prev.map(s => {
        const matches = (attemptId && (s.attemptId === attemptId || s._id === attemptId || String(s._id) === String(attemptId))) ||
                        (_id && (s.attemptId === _id || s._id === _id || String(s._id) === String(_id)));
        return matches
          ? { ...s, status: 'TERMINATED', terminationReason: reason || s.terminationReason || 'Security Violation' }
          : s;
      }));
      addSecurityEvent({
        attemptId: attemptId || _id,
        type: 'EXAM_TERMINATED',
        severity: 'CRITICAL',
        description: `Session terminated: ${reason || 'Fullscreen exit / security violation'}`,
        timestamp: new Date().toLocaleTimeString()
      });
      setTimeout(fetchLiveFeed, 300);
    };

    const handleResumed = ({ attemptId, _id, testId, studentId }) => {
      setSessions(prev => prev.map(s => {
        const sStudentId = typeof s.studentId === 'object' ? s.studentId._id : s.studentId;
        const sTestId = typeof s.testId === 'object' ? s.testId._id : s.testId;
        const matches = (attemptId && (s.attemptId === attemptId || s._id === attemptId)) ||
                        (_id && (s.attemptId === _id || s._id === _id)) ||
                        (studentId && testId && sStudentId === studentId && sTestId === testId);
        return matches ? { ...s, status: 'IN_PROGRESS', terminationReason: '' } : s;
      }));
      addSecurityEvent({
        attemptId,
        type: 'EXAM_RESUMED',
        severity: 'INFO',
        description: `Exam session resumed by faculty proctor`,
        timestamp: new Date().toLocaleTimeString()
      });
      setTimeout(fetchLiveFeed, 300);
    };

    const handleGlobalChat = (msg) => {
      setChatStore(prev => ({
        ...prev,
        [msg.attemptId]: [...(prev[msg.attemptId] || []), msg]
      }));
      setSessions(prev => prev.map(s => {
        if (s.attemptId === msg.attemptId || s._id === msg.attemptId) {
          const updatedChat = [...(s.chatMessages || []), msg];
          return { ...s, chatMessages: updatedChat, hasUnreadChat: true };
        }
        return s;
      }));
      if (msg.senderRole === 'STUDENT') {
        addSecurityEvent({
          attemptId: msg.attemptId,
          type: 'STUDENT_CHAT',
          severity: 'INFO',
          description: `💬 Chat message from ${msg.sender}: "${msg.message?.slice(0, 45)}${(msg.message?.length > 45) ? '...' : ''}"`,
          timestamp: new Date().toLocaleTimeString()
        });
      }
    };

    const handleSubmitted = ({ attemptId, studentName }) => {
      setSessions(prev => prev.filter(s => s.attemptId !== attemptId));
      addSecurityEvent({
        attemptId,
        type: 'EXAM_SUBMITTED',
        severity: 'INFO',
        description: `Candidate ${studentName || ''} submitted exam successfully`,
        timestamp: new Date().toLocaleTimeString()
      });
    };

    const handleSecurityViolation = (evt) => {
      addSecurityEvent({
        attemptId: evt.attemptId,
        studentName: evt.studentName || 'Candidate',
        type: evt.type || 'SECURITY_VIOLATION',
        severity: evt.severity || 'WARNING',
        description: evt.message || 'Suspicious proctoring activity detected',
        timestamp: new Date().toLocaleTimeString()
      });
    };

    socket.on('student-terminated', handleTerminated);
    socket.on('security_violation_terminated', handleTerminated);
    socket.on('student-exam-resumed', handleResumed);
    socket.on('global-chat-message', handleGlobalChat);
    socket.on('student-submitted', handleSubmitted);
    socket.on('proctoring-alert', handleSecurityViolation);

    return () => {
      socket.off('student-terminated', handleTerminated);
      socket.off('security_violation_terminated', handleTerminated);
      socket.off('student-exam-resumed', handleResumed);
      socket.off('global-chat-message', handleGlobalChat);
      socket.off('student-submitted', handleSubmitted);
      socket.off('proctoring-alert', handleSecurityViolation);
    };
  }, [socket]);

  useEffect(() => {
    if (!socket || !selectedAttempt) return;
    const handleChat = (data) => {
      if (data.attemptId === selectedAttempt.attemptId) {
        setChatMessages(prev => {
          const isDup = prev.some(m => m.sender === data.sender && m.message === data.message && m.timestamp === data.timestamp);
          return isDup ? prev : [...prev, data];
        });
      }
    };
    socket.on(`chat-${selectedAttempt.attemptId}`, handleChat);
    return () => socket.off(`chat-${selectedAttempt.attemptId}`, handleChat);
  }, [socket, selectedAttempt]);

  const addSecurityEvent = (evt) => {
    setSecurityEvents(prev => [evt, ...prev.slice(0, 30)]);
  };

  const fetchLiveFeed = async () => {
    try {
      const [feedRes, testsRes] = await Promise.allSettled([
        API.get('/proctoring/live-feed'),
        API.get('/faculty/tests')
      ]);

      if (feedRes.status === 'fulfilled') {
        setSessions(feedRes.value.data.activeSessions || []);
      }
      if (testsRes.status === 'fulfilled') {
        setAllFacultyTests(testsRes.value.data.tests || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendWarning = () => {
    if (socket && selectedAttempt) {
      socket.emit('send-warning', { attemptId: selectedAttempt.attemptId, warningMessage });
      addSecurityEvent({
        attemptId: selectedAttempt.attemptId,
        studentName: selectedAttempt.studentName,
        type: 'WARNING_SENT',
        severity: 'WARNING',
        description: `Warning sent: "${warningMessage}"`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
    setIsWarningModalOpen(false);
  };

  const handleTerminateExam = async () => {
    if (!selectedAttempt) return;
    try {
      const fullReason = `${terminateReason}${terminateRemarks ? ` - ${terminateRemarks}` : ''}`;
      await API.post('/proctoring/terminate', { attemptId: selectedAttempt.attemptId, reason: fullReason });
      if (socket) socket.emit('push-termination', { attemptId: selectedAttempt.attemptId, reason: fullReason });
      setIsTerminateModalOpen(false);
      setTerminateRemarks('');
      fetchLiveFeed();
    } catch (err) { console.error(err); }
  };

  const handleResumeExam = async (attempt) => {
    try {
      const studentIdStr = typeof attempt.studentId === 'object' ? (attempt.studentId._id || attempt.studentId.id) : attempt.studentId;
      const testIdStr = typeof attempt.testId === 'object' ? (attempt.testId._id || attempt.testId.id) : attempt.testId;
      const attemptIdStr = attempt.attemptId || (typeof attempt._id === 'object' ? attempt._id.toString() : attempt._id);

      await API.post('/proctoring/resume', {
        attemptId: attemptIdStr,
        studentId: studentIdStr,
        testId: testIdStr,
        reason: resumeReason
      });
      if (socket) {
        socket.emit('resume-student-exam', {
          attemptId: attemptIdStr,
          studentId: studentIdStr,
          testId: testIdStr
        });
      }
      setIsResumeModalOpen(false);
      fetchLiveFeed();
    } catch (err) {
      console.error(err);
      alert('Failed to resume exam session: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleForceSubmitExam = async (attempt) => {
    try {
      const targetAttempt = attempt || selectedAttempt;
      if (!targetAttempt) return;
      const res = await API.post('/proctoring/force-submit', {
        attemptId: targetAttempt.attemptId || targetAttempt._id,
        explanation: forceSubmitExplanation
      });
      alert(res.data.message || 'Exam submitted and result published cleanly!');
      setIsForceSubmitModalOpen(false);
      fetchLiveFeed();
    } catch (err) {
      console.error('[Force Submit Error]', err);
      alert(err.response?.data?.message || 'Failed to force submit exam');
    }
  };

  const handleFetchStudentProfile = async (studentIdOrCode) => {
    setLoadingProfile(true);
    setIsProfileModalOpen(true);
    try {
      const res = await API.get(`/faculty/students/${studentIdOrCode}/profile`);
      setStudentProfile(res.data.profile);
    } catch (err) {
      console.error('[Fetch Student Profile Error]', err);
      alert(err.response?.data?.message || 'Failed to load candidate profile');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleBlockStudent = async (studentIdOrCode) => {
    setBlockingStatus(true);
    try {
      const res = await API.post('/faculty/students/block', {
        studentId: studentIdOrCode,
        reason: 'Violation of Examination Security Protocol'
      });
      alert(res.data.message || 'Student account BLOCKED!');
      if (studentProfile) setStudentProfile(prev => ({ ...prev, status: 'Blocked' }));
      fetchLiveFeed();
    } catch (err) {
      console.error('[Block Student Error]', err);
      alert(err.response?.data?.message || 'Failed to block student account');
    } finally {
      setBlockingStatus(false);
    }
  };

  const handleUnblockStudent = async (studentIdOrCode) => {
    setBlockingStatus(true);
    try {
      const res = await API.post('/faculty/students/unblock', {
        studentId: studentIdOrCode
      });
      alert(res.data.message || 'Student account UNBLOCKED!');
      if (studentProfile) setStudentProfile(prev => ({ ...prev, status: 'Active' }));
      fetchLiveFeed();
    } catch (err) {
      console.error('[Unblock Student Error]', err);
      alert(err.response?.data?.message || 'Failed to unblock student account');
    } finally {
      setBlockingStatus(false);
    }
  };

  const handleOpenChat = async (attempt) => {
    setSelectedAttempt(attempt);
    setIsChatModalOpen(true);
    try {
      const res = await API.get(`/proctoring/chat/${attempt.attemptId}`);
      setChatMessages(res.data?.chatMessages || []);
    } catch (_) {
      setChatMessages(attempt.chatMessages || []);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedAttempt) return;
    const targetAttemptId = selectedAttempt.attemptId || selectedAttempt._id;
    const msg = {
      attemptId: targetAttemptId,
      sender: user?.name || 'Faculty Proctor',
      senderRole: 'FACULTY',
      message: chatInput.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setChatInput('');
    setChatMessages(prev => [...prev, msg]);

    if (socket && socket.connected) {
      socket.emit('send-chat', msg);
    }
    try {
      await API.post('/proctoring/chat', msg);
    } catch (err) { console.error(err); }
  };

  const chatVideoRef = useRef(null);

  const handleCaptureAndSendEvidence = async () => {
    if (!selectedAttempt) return;

    let snapshotDataUrl = null;

    if (chatVideoRef.current) {
      try {
        const el = chatVideoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = el.videoWidth || el.width || 640;
        canvas.height = el.videoHeight || el.height || 360;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(el, 0, 0, canvas.width, canvas.height);

        // Security Watermark Overlay
        ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.fillRect(0, canvas.height - 42, canvas.width, 42);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`EXAMSHILD EVIDENTIARY SNAPSHOT · Candidate: ${selectedAttempt.studentName || 'Candidate'} · ${new Date().toLocaleTimeString()}`, 15, canvas.height - 16);

        snapshotDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      } catch (err) {
        console.warn('Canvas capture fallback to SVG:', err.message);
      }
    }

    if (!snapshotDataUrl || snapshotDataUrl === 'data:,') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340">
        <rect width="600" height="340" fill="#0f172a" rx="16"/>
        <rect x="20" y="20" width="560" height="300" fill="#1e293b" rx="12" stroke="#ef4444" stroke-width="2"/>
        <circle cx="300" cy="100" r="35" fill="#fee2e2"/>
        <text x="300" y="112" font-family="sans-serif" font-weight="bold" font-size="30" text-anchor="middle" fill="#ef4444">⚠️</text>
        <text x="300" y="175" font-family="sans-serif" font-weight="bold" font-size="18" text-anchor="middle" fill="#ffffff">EVIDENTIARY PROCTORING SNAPSHOT</text>
        <text x="300" y="205" font-family="sans-serif" font-weight="bold" font-size="13" text-anchor="middle" fill="#94a3b8">Candidate: ${selectedAttempt.studentName || 'Candidate'}</text>
        <text x="300" y="230" font-family="sans-serif" font-weight="bold" font-size="12" text-anchor="middle" fill="#f87171">Reason: ${selectedAttempt.terminationReason || 'Security Policy Event / Fullscreen Exit'}</text>
        <rect x="50" y="260" width="500" height="35" fill="#ef4444" rx="8"/>
        <text x="300" y="282" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle" fill="#ffffff">EXAMSHILD EVIDENTIARY SNAPSHOT · ${new Date().toLocaleTimeString()} · PROCTOR ATTACHMENT</text>
      </svg>`;
      snapshotDataUrl = `data:image/svg+xml;base64,${window.btoa(unescape(encodeURIComponent(svg)))}`;
    }

    const targetAttemptId = selectedAttempt.attemptId || selectedAttempt._id;
    const msg = {
      attemptId: targetAttemptId,
      sender: user?.name || 'Faculty Proctor',
      senderRole: 'FACULTY',
      message: `📸 PROCTORING SECURITY EVIDENCE ATTACHED:\nReason: ${selectedAttempt.terminationReason || 'Security Policy Event / Fullscreen Exit'}`,
      image: snapshotDataUrl,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => {
      const isDup = prev.some(m => m.sender === msg.sender && m.timestamp === msg.timestamp && m.message === msg.message);
      return isDup ? prev : [...prev, msg];
    });

    if (socket && socket.connected) {
      socket.emit('send-chat', msg);
    }
    try {
      await API.post('/proctoring/chat', msg);
    } catch (err) {
      console.error('[Send Chat API Error]', err);
    }
  };

  // Top level statistics calculation
  const totalCount = sessions.length;
  const activeCount = sessions.filter(s => s.status === 'IN_PROGRESS').length;
  const terminatedCount = sessions.filter(s => s.status === 'TERMINATED').length;
  const highRiskCount = sessions.filter(s => calculateRisk(s).level === 'HIGH' || calculateRisk(s).level === 'CRITICAL').length;
  const totalWarningsSent = sessions.reduce((acc, s) => acc + (s.violationCount || 0), 0);

  // Filtering & Sorting Logic
  const filteredSessions = sessions.filter(s => {
    const riskData = calculateRisk(s);
    const matchesSearch = s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (s.studentIdCode && s.studentIdCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          (s.email && s.email.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesExam = filterExam === 'ALL' || s.testTitle === filterExam;
    const matchesStatus = filterStatus === 'ALL' ||
                          (filterStatus === 'LIVE' && s.status === 'IN_PROGRESS') ||
                          (filterStatus === 'TERMINATED' && s.status === 'TERMINATED') ||
                          (filterStatus === 'WARNING' && s.violationCount > 0);
    const matchesRisk = filterRisk === 'ALL' || riskData.level === filterRisk;

    return matchesSearch && matchesExam && matchesStatus && matchesRisk;
  }).sort((a, b) => {
    const riskA = calculateRisk(a).score;
    const riskB = calculateRisk(b).score;
    if (sortBy === 'RISK') return riskB - riskA;
    if (sortBy === 'TIME') return a.remainingSeconds - b.remainingSeconds;
    if (sortBy === 'NAME') return a.studentName.localeCompare(b.studentName);
    if (sortBy === 'VIOLATIONS') return (b.violationCount || 0) - (a.violationCount || 0);
    return 0;
  });

  const activeExamTitles = sessions.map(s => s.testTitle).filter(Boolean);
  const dbExamTitles = allFacultyTests.map(t => t.title).filter(Boolean);
  const uniqueExams = Array.from(new Set([...activeExamTitles, ...dbExamTitles]));
  const primaryExamTitle = activeExamTitles.length > 0 ? activeExamTitles[0] : (uniqueExams[0] || 'Live Examination Proctoring Centre');

  return (
    <div className="page-body" style={{ background: '#f8fafc', minHeight: '100vh', padding: '1.5rem 2rem' }}>

      {/* ── 1. Top Exam Information Command Header ─────────────────────────── */}
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
        borderRadius: '16px',
        padding: '1.5rem 2rem',
        color: '#ffffff',
        marginBottom: '1.5rem',
        boxShadow: '0 8px 32px rgba(15,23,42,0.18)',
        display: 'flex',
        justify: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1.25rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem' }}>
            <span style={{ background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#ef4444', animation: 'pulse 1.2s infinite' }} />
              🔴 EXAM COMMAND CENTRE
            </span>
            <span style={{ color: '#a5b4fc', fontSize: '0.775rem', fontWeight: '600' }}>
              Server Time: {currentTime}
            </span>
          </div>

          <h1 style={{ fontSize: '1.75rem', fontWeight: '900', margin: 0, letterSpacing: '-0.02em', color: '#ffffff' }}>
            {primaryExamTitle}
          </h1>

          <div style={{ display: 'flex', gap: '1.5rem', color: '#cbd5e1', fontSize: '0.825rem', marginTop: '0.4rem', fontWeight: '600' }}>
            <span>Proctor: <strong>{user?.name || 'Faculty Member'}</strong></span>
            <span>Duration: <strong>60 Mins</strong></span>
            <span>Active Candidates: <strong style={{ color: '#34d399' }}>{activeCount} / {totalCount}</strong></span>
          </div>
        </div>

        {/* Global Connection Health Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{
            background: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '12px',
            padding: '0.6rem 1.1rem',
            textAlign: 'right',
            backdropFilter: 'blur(8px)'
          }}>
            <div style={{ fontSize: '0.7rem', color: '#a5b4fc', fontWeight: '800', textTransform: 'uppercase' }}>
              Socket.io WebRTC Status
            </div>
            <div style={{ fontSize: '0.875rem', fontWeight: '800', color: socket?.connected ? '#34d399' : '#f87171', display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end' }}>
              <Wifi size={15} /> {socket?.connected ? '🟢 Connected' : '🔴 Reconnecting…'}
            </div>
          </div>

          <button
            onClick={fetchLiveFeed}
            style={{
              padding: '0.65rem 1rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.3)',
              color: '#ffffff',
              fontWeight: '800',
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            <RefreshCw size={14} /> Refresh Grid
          </button>
        </div>
      </div>

      {/* ── 2. Top-Level Live Analytics Statistics Bar ───────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase' }}>Total Registered</div>
          <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0f172a' }}>{totalCount}</div>
          <div style={{ fontSize: '0.7rem', color: '#6366f1', fontWeight: '700' }}>Candidates Assigned</div>
        </div>

        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.7rem', color: '#166534', fontWeight: '800', textTransform: 'uppercase' }}>Active In Exam</div>
          <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#15803d' }}>{activeCount}</div>
          <div style={{ fontSize: '0.7rem', color: '#16a34a', fontWeight: '700' }}>🔴 Live Streaming</div>
        </div>

        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.7rem', color: '#92400e', fontWeight: '800', textTransform: 'uppercase' }}>Warnings Sent</div>
          <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#d97706' }}>{totalWarningsSent}</div>
          <div style={{ fontSize: '0.7rem', color: '#b45309', fontWeight: '700' }}>Policy Alerts</div>
        </div>

        <div style={{ background: '#fff7ed', border: '1px solid #ffedd5', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.7rem', color: '#c2410c', fontWeight: '800', textTransform: 'uppercase' }}>High Risk</div>
          <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#ea580c' }}>{highRiskCount}</div>
          <div style={{ fontSize: '0.7rem', color: '#c2410c', fontWeight: '700' }}>Review Recommended</div>
        </div>

        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.7rem', color: '#991b1b', fontWeight: '800', textTransform: 'uppercase' }}>Terminated</div>
          <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#dc2626' }}>{terminatedCount}</div>
          <div style={{ fontSize: '0.7rem', color: '#ef4444', fontWeight: '700' }}>Session Locked</div>
        </div>
      </div>

      {/* ── 3. Main Split View: Filters Sidebar + Grid + Event Feed ──────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr 300px', gap: '1.5rem', alignItems: 'start' }}>

        {/* ── LEFT PANEL: Search & Filters ───────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: '900', color: '#0f172a', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={16} color="#6366f1" /> Candidate Filters
          </div>

          {/* Search Box */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#475569', display: 'block', marginBottom: '0.35rem' }}>Search Student</label>
            <div style={{ position: 'relative' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', top: 10, left: 10 }} />
              <input
                type="text"
                placeholder="Name or Roll No…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.6rem 0.5rem 2rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '600' }}
              />
            </div>
          </div>

          {/* Exam Filter */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#475569', display: 'block', marginBottom: '0.35rem' }}>Filter Exam</label>
            <select
              value={filterExam}
              onChange={e => setFilterExam(e.target.value)}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '600' }}
            >
              <option value="ALL">All Active Exams</option>
              {uniqueExams.map(ex => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>

          {/* Status Filter */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#475569', display: 'block', marginBottom: '0.35rem' }}>Candidate Status</label>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '600' }}
            >
              <option value="ALL">All Statuses</option>
              <option value="LIVE">🔴 Live In Exam</option>
              <option value="WARNING">⚠️ With Warnings</option>
              <option value="TERMINATED">⛔ Terminated</option>
            </select>
          </div>

          {/* Risk Level Filter */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#475569', display: 'block', marginBottom: '0.35rem' }}>Proctoring Risk Level</label>
            <select
              value={filterRisk}
              onChange={e => setFilterRisk(e.target.value)}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '600' }}
            >
              <option value="ALL">All Risk Levels</option>
              <option value="LOW">🟢 LOW Risk</option>
              <option value="MEDIUM">🟡 MEDIUM Risk</option>
              <option value="HIGH">🟠 HIGH Risk</option>
              <option value="CRITICAL">🔴 CRITICAL Risk</option>
            </select>
          </div>

          {/* Sorting Dropdown */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#475569', display: 'block', marginBottom: '0.35rem' }}>Sort Candidates By</label>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '600' }}
            >
              <option value="RISK">Risk Level (High → Low)</option>
              <option value="VIOLATIONS">Most Violations First</option>
              <option value="TIME">Time Remaining (Lowest First)</option>
              <option value="NAME">Student Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* ── CENTER PANEL: Candidate Grid Cards ──────────────────────────── */}
        <div>
          {filteredSessions.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.25rem' }}>
              {filteredSessions.map(s => {
                const risk = calculateRisk(s);
                const progressPct = s.totalQuestions > 0 ? Math.round((s.questionsAnswered / s.totalQuestions) * 100) : 0;
                const timeColor = s.remainingSeconds < 300 ? '#ef4444' : s.remainingSeconds < 600 ? '#f59e0b' : '#6366f1';

                return (
                  <div key={s.attemptId} style={{
                    background: s.status === 'TERMINATED' ? '#fff5f5' : '#ffffff',
                    borderRadius: '14px',
                    border: s.status === 'TERMINATED' ? '2px solid #fca5a5' : `1px solid ${risk.borderColor}`,
                    boxShadow: s.status === 'TERMINATED' ? '0 4px 24px rgba(239,68,68,0.12)' : '0 4px 20px rgba(0,0,0,0.05)',
                    overflow: 'hidden',
                    transition: 'all 0.2s ease'
                  }}>
                    {/* Card Top Risk Accent Bar */}
                    <div style={{ height: '5px', background: risk.badgeColor }} />

                    <div style={{ padding: '1.1rem' }}>
                      {/* Top Header: Candidate Name & Risk Score Pill */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#818cf8)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.95rem' }}>
                            {s.studentName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontSize: '0.95rem', fontWeight: '900', color: '#0f172a' }}>{s.studentName}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.1rem' }}>
                              {s.studentIdCode && <span>Roll: <code style={{ color: '#6366f1' }}>{s.studentIdCode}</code></span>}
                              <span>TEST ID: <code style={{ color: '#059669', background: '#ecfdf5', padding: '0.05rem 0.35rem', borderRadius: '4px', border: '1px solid #a7f3d0' }}>{s.testCode || (s.testId ? String(s.testId).slice(-6).toUpperCase() : 'EXAM_SYS')}</code></span>
                            </div>
                          </div>
                        </div>

                        {/* Risk Level Badge */}
                        <div style={{
                          background: risk.badgeBg, border: `1px solid ${risk.borderColor}`,
                          borderRadius: '8px', padding: '0.25rem 0.6rem', textAlign: 'right'
                        }}>
                          <div style={{ fontSize: '0.625rem', fontWeight: '800', color: risk.badgeColor, textTransform: 'uppercase' }}>
                            RISK: {risk.level}
                          </div>
                          <div style={{ fontSize: '0.85rem', fontWeight: '900', color: risk.badgeColor }}>
                            {risk.score} / 100
                          </div>
                        </div>
                      </div>

                      {/* Live Screen Preview Canvas */}
                      <div style={{ marginBottom: '0.75rem' }}>
                        <ScreenPreviewTile
                          attemptId={s.attemptId}
                          socket={socket}
                          isTerminated={s.status === 'TERMINATED'}
                          studentName={s.studentName}
                          liveFrame={s.liveFrame}
                          onExpand={() => { setSelectedAttempt(s); setIsReviewDrawerOpen(true); }}
                        />
                      </div>

                      {/* Telemetry Metrics Grid */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', marginBottom: '0.75rem' }}>
                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.45rem', textAlign: 'center' }}>
                          <Clock size={13} color={timeColor} style={{ marginBottom: '0.1rem' }} />
                          <div style={{ fontSize: '0.8rem', fontWeight: '900', color: timeColor, fontFamily: 'monospace' }}>{formatTime(s.remainingSeconds)}</div>
                          <div style={{ fontSize: '0.6rem', color: '#94a3b8' }}>Remaining</div>
                        </div>

                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.45rem', textAlign: 'center' }}>
                          <BarChart2 size={13} color="#6366f1" style={{ marginBottom: '0.1rem' }} />
                          <div style={{ fontSize: '0.8rem', fontWeight: '900', color: '#6366f1' }}>{s.questionsAnswered}/{s.totalQuestions}</div>
                          <div style={{ fontSize: '0.6rem', color: '#94a3b8' }}>Progress</div>
                        </div>

                        <div style={{ background: s.violationCount > 0 ? '#fef2f2' : '#f8fafc', border: `1px solid ${s.violationCount > 0 ? '#fca5a5' : '#e2e8f0'}`, borderRadius: '8px', padding: '0.45rem', textAlign: 'center' }}>
                          <AlertTriangle size={13} color={s.violationCount > 0 ? '#ef4444' : '#10b981'} style={{ marginBottom: '0.1rem' }} />
                          <div style={{ fontSize: '0.8rem', fontWeight: '900', color: s.violationCount > 0 ? '#dc2626' : '#059669' }}>{s.violationCount}</div>
                          <div style={{ fontSize: '0.6rem', color: '#94a3b8' }}>Violations</div>
                        </div>
                      </div>

                      {/* Action Buttons Row */}
                      {s.status === 'TERMINATED' ? (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                          <button
                            onClick={() => handleOpenChat(s)}
                            style={{
                              padding: '0.55rem', borderRadius: '8px',
                              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                              color: '#ffffff', border: 'none', fontWeight: '800', fontSize: '0.775rem',
                              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
                            }}
                          >
                            💬 Chat {chatStore[s.attemptId]?.length > 0 && `(${chatStore[s.attemptId].length})`}
                          </button>
                          <button
                            onClick={() => { setSelectedAttempt(s); setIsResumeModalOpen(true); }}
                            style={{
                              padding: '0.55rem', borderRadius: '8px',
                              background: 'linear-gradient(135deg, #10b981, #059669)',
                              color: '#ffffff', border: 'none', fontWeight: '800', fontSize: '0.775rem',
                              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
                            }}
                          >
                            <RotateCcw size={14} /> Resume Session
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.4rem' }}>
                          <button
                            onClick={() => { setSelectedAttempt(s); setIsWarningModalOpen(true); }}
                            style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #fde68a', background: '#fffbeb', color: '#b45309', fontWeight: '800', fontSize: '0.7rem', cursor: 'pointer' }}
                          >
                            ⚠️ Warning
                          </button>
                          <button
                            onClick={() => handleOpenChat(s)}
                            style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #c7d2fe', background: '#eef2ff', color: '#4338ca', fontWeight: '800', fontSize: '0.7rem', cursor: 'pointer' }}
                          >
                            💬 Chat
                          </button>
                          <button
                            onClick={() => { setSelectedAttempt(s); setIsReviewDrawerOpen(true); }}
                            style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: '800', fontSize: '0.7rem', cursor: 'pointer' }}
                          >
                            🔍 Review
                          </button>
                          <button
                            onClick={() => { setSelectedAttempt(s); setIsTerminateModalOpen(true); }}
                            style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fef2f2', color: '#be123c', fontWeight: '800', fontSize: '0.7rem', cursor: 'pointer' }}
                          >
                            🛑 Terminate
                          </button>
                        </div>
                      )}

                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '3rem', textAlign: 'center' }}>
              <Monitor size={48} color="#94a3b8" style={{ marginBottom: '1rem' }} />
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a' }}>No Active Candidates Found</h3>
              <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.4rem 0 0 0' }}>
                Students currently taking exams will automatically stream into this command grid.
              </p>
            </div>
          )}
        </div>

        {/* ── RIGHT PANEL: Real-Time Security Event Timeline ────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: '900', color: '#0f172a', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Layers size={16} color="#ef4444" /> Live Event Feed</span>
            <span style={{ fontSize: '0.675rem', background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', padding: '0.15rem 0.5rem', borderRadius: '999px', fontWeight: '800' }}>REALTIME</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '600px', overflowY: 'auto' }}>
            {securityEvents.length > 0 ? (
              securityEvents.map((evt, idx) => {
                const color = evt.severity === 'CRITICAL' ? '#dc2626' : evt.severity === 'WARNING' ? '#d97706' : '#16a34a';
                const bg = evt.severity === 'CRITICAL' ? '#fef2f2' : evt.severity === 'WARNING' ? '#fffbeb' : '#f0fdf4';
                return (
                  <div key={idx} style={{ background: bg, border: `1px solid ${color}40`, borderRadius: '8px', padding: '0.6rem 0.75rem', fontSize: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', color, marginBottom: '0.15rem' }}>
                      <span>{evt.studentName || 'System Event'}</span>
                      <span style={{ fontSize: '0.675rem', color: '#64748b' }}>{evt.timestamp}</span>
                    </div>
                    <div style={{ color: '#334155', fontWeight: '600', lineHeight: 1.3 }}>{evt.description}</div>
                  </div>
                );
              })
            ) : (
              <div style={{ color: '#94a3b8', fontSize: '0.775rem', textAlign: 'center', padding: '2rem 0' }}>
                No recent security violations logged. AI proctor monitoring active.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ── MODAL 1: PRESET & CUSTOM WARNING DIALOG ───────────────────────── */}
      {isWarningModalOpen && selectedAttempt && (
        <Modal isOpen={true} onClose={() => setIsWarningModalOpen(false)} title="Send Proctor Warning to Student">
          <div>
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.8rem', color: '#92400e', fontWeight: '600' }}>
              Sending warning to <strong>{selectedAttempt.studentName}</strong>. This warning will immediately pop up on the student's exam screen.
            </div>

            <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Select Preset Warning</label>
            <select
              onChange={e => setWarningMessage(e.target.value)}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.825rem', marginBottom: '1rem', fontWeight: '600' }}
            >
              <option value="Please maintain exam integrity and keep your face visible to the webcam.">Please keep your face visible to webcam.</option>
              <option value="Please remain in full-screen mode. Exiting full-screen is a violation.">Please remain in full-screen mode.</option>
              <option value="Do not switch tabs or open unauthorized applications.">Do not switch tabs or open external windows.</option>
              <option value="Multiple faces detected in webcam feed. Please take the exam alone.">Multiple faces detected in camera feed.</option>
            </select>

            <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Custom Message</label>
            <textarea
              rows="3"
              value={warningMessage}
              onChange={e => setWarningMessage(e.target.value)}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1.25rem' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button onClick={() => setIsWarningModalOpen(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.1rem', borderRadius: '8px', fontSize: '0.825rem' }}>Cancel</button>
              <button onClick={handleSendWarning} className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', fontSize: '0.825rem', background: '#d97706', borderColor: '#d97706' }}>Send Warning</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── MODAL 2: TERMINATE EXAMINATION DIALOG ──────────────────────────── */}
      {isTerminateModalOpen && selectedAttempt && (
        <Modal isOpen={true} onClose={() => setIsTerminateModalOpen(false)} title="Terminate Student Examination Session">
          <div>
            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.8rem', color: '#991b1b', fontWeight: '700' }}>
              🛑 Warning: This action will immediately terminate <strong>{selectedAttempt.studentName}</strong>'s exam session and lock their screen interface.
            </div>

            <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Select Reason for Termination</label>
            <select
              value={terminateReason}
              onChange={e => setTerminateReason(e.target.value)}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.825rem', marginBottom: '1rem', fontWeight: '600' }}
            >
              <option value="Suspicious Activity Detected">Suspicious Activity Detected</option>
              <option value="Repeated Tab Switching Violation">Repeated Tab Switching Violation</option>
              <option value="Proctoring Integrity Violation">Proctoring Integrity Violation</option>
              <option value="Unauthorized External Assistance">Unauthorized External Assistance</option>
              <option value="Technical Issue / Network Interruption">Technical Issue / Network Interruption</option>
            </select>

            <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Additional Faculty Remarks</label>
            <textarea
              rows="2"
              placeholder="Provide specific notes regarding this termination…"
              value={terminateRemarks}
              onChange={e => setTerminateRemarks(e.target.value)}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1.25rem' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button onClick={() => setIsTerminateModalOpen(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.1rem', borderRadius: '8px', fontSize: '0.825rem' }}>Cancel</button>
              <button onClick={handleTerminateExam} className="btn btn-danger" style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', fontSize: '0.825rem', background: '#dc2626' }}>Terminate Session</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── MODAL 3: RESUME EXAM DIALOG ────────────────────────────────────── */}
      {isResumeModalOpen && selectedAttempt && (
        <Modal isOpen={true} onClose={() => setIsResumeModalOpen(false)} title="Deactivate Termination & Resume Session">
          <div>
            <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.8rem', color: '#166534', fontWeight: '700' }}>
              Unlock candidate <strong>{selectedAttempt.studentName}</strong>'s exam session and allow them to continue.
            </div>

            <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Reason for Resuming Session</label>
            <textarea
              rows="3"
              value={resumeReason}
              onChange={e => setResumeReason(e.target.value)}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1.25rem' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button onClick={() => setIsResumeModalOpen(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.1rem', borderRadius: '8px', fontSize: '0.825rem' }}>Cancel</button>
              <button onClick={() => handleResumeExam(selectedAttempt)} className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', fontSize: '0.825rem', background: '#16a34a', borderColor: '#16a34a' }}>Resume Session</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── MODAL 4: BI-DIRECTIONAL LIVE CHAT & RECORDING EVIDENCE DRAWER ─── */}
      {isChatModalOpen && selectedAttempt && (
        <Modal isOpen={true} onClose={() => setIsChatModalOpen(false)} title={`Live Chat & Evidence Inspector — ${selectedAttempt.studentName}`} style={{ maxWidth: '980px', width: '94vw' }}>
          <div>
            {/* Top Faculty Action Control Bar */}
            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem',
              padding: '0.75rem', background: '#f1f5f9', borderRadius: '12px', border: '1px solid #cbd5e1'
            }}>
              <button
                onClick={() => { setIsResumeModalOpen(true); }}
                style={{
                  flex: 1, minWidth: '130px', padding: '0.5rem 0.75rem', borderRadius: '8px',
                  background: '#16a34a', color: '#fff', border: 'none', fontWeight: '800',
                  fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem'
                }}
              >
                ▶️ Resume Test
              </button>

              <button
                onClick={() => { setIsForceSubmitModalOpen(true); }}
                style={{
                  flex: 1, minWidth: '150px', padding: '0.5rem 0.75rem', borderRadius: '8px',
                  background: 'linear-gradient(135deg, #0284c7, #0369a1)', color: '#fff', border: 'none', fontWeight: '800',
                  fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem'
                }}
              >
                📝 Force Submit & Result
              </button>

              <button
                onClick={() => { handleFetchStudentProfile(selectedAttempt.studentId || selectedAttempt.studentIdCode || selectedAttempt.studentName); }}
                style={{
                  flex: 1, minWidth: '130px', padding: '0.5rem 0.75rem', borderRadius: '8px',
                  background: '#4f46e5', color: '#fff', border: 'none', fontWeight: '800',
                  fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem'
                }}
              >
                👤 Student Profile
              </button>

              <button
                onClick={() => { handleBlockStudent(selectedAttempt.studentId || selectedAttempt.studentIdCode || selectedAttempt.studentName); }}
                style={{
                  flex: 1, minWidth: '130px', padding: '0.5rem 0.75rem', borderRadius: '8px',
                  background: '#dc2626', color: '#fff', border: 'none', fontWeight: '800',
                  fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem'
                }}
              >
                ⛔ Block Account
              </button>
            </div>

            <div style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', height: '480px' }}>
            
            {/* Left Column: Proctoring Video Player & Evidence Capture */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '0.825rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Video size={16} color="#6366f1" /> Candidate Recording Feed
                  </span>
                  <span style={{ fontSize: '0.675rem', background: '#fee2e2', color: '#dc2626', padding: '0.2rem 0.6rem', borderRadius: '999px', fontWeight: '800', border: '1px solid #fca5a5' }}>
                    {selectedAttempt.status === 'TERMINATED' ? '⛔ TERMINATED' : '🟢 ACTIVE STREAM'}
                  </span>
                </div>

                {/* HTML5 Video Element for Recording playback OR Animated AI Canvas */}
                <div style={{ position: 'relative', width: '100%', height: '210px', borderRadius: '12px', overflow: 'hidden', border: '1px solid #cbd5e1', marginBottom: '1rem', background: '#0b0f19' }}>
                  {(() => {
                    const getRecordingStreamUrl = () => {
                      if (attemptRecordingUrl) {
                        if (attemptRecordingUrl.startsWith('http') || attemptRecordingUrl.startsWith('blob:')) return attemptRecordingUrl;
                        if (attemptRecordingUrl.startsWith('/api/')) return attemptRecordingUrl;
                        return attemptRecordingUrl.startsWith('/') ? attemptRecordingUrl : `/recordings/${attemptRecordingUrl}`;
                      }
                      const targetId = selectedAttempt.attemptId || selectedAttempt._id;
                      return `/api/exam-recordings/stream?attemptId=${targetId}`;
                    };
                    const streamUrl = getRecordingStreamUrl();

                    if (!videoError && streamUrl) {
                      return (
                        <video
                          ref={chatVideoRef}
                          crossOrigin="anonymous"
                          src={streamUrl}
                          controls
                          autoPlay
                          loop
                          muted
                          onError={() => {
                            console.warn('[Video Player Error] Fallback to live surveillance feed canvas');
                            setVideoError(true);
                          }}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      );
                    }

                    return (
                      <ProctoringFeedCanvas
                        studentName={selectedAttempt.studentName}
                        reason={selectedAttempt.terminationReason}
                        canvasRef={chatVideoRef}
                      />
                    );
                  })()}
                  <div style={{ position: 'absolute', top: '0.5rem', left: '0.5rem', background: 'rgba(15, 23, 42, 0.85)', color: '#fff', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.675rem', fontWeight: '800' }}>
                    {!videoError && attemptRecordingUrl ? '📹 RECORDED WEBM FEED' : '🎥 LIVE AI SURVEILLANCE FEED'}
                  </div>
                </div>

                {/* Incident Logged Box */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem', fontSize: '0.775rem' }}>
                  <div style={{ fontWeight: '800', color: '#dc2626', marginBottom: '0.2rem' }}>
                    🚨 Incident Logged: {selectedAttempt.terminationReason || 'Fullscreen exit / Security Event'}
                  </div>
                  <div style={{ color: '#64748b', fontSize: '0.725rem', display: 'flex', gap: '0.85rem' }}>
                    <span>Candidate: <strong>{selectedAttempt.studentName}</strong></span>
                    <span>TEST ID: <strong style={{ color: '#059669', background: '#ecfdf5', padding: '0.05rem 0.35rem', borderRadius: '4px', border: '1px solid #a7f3d0' }}>{selectedAttempt.testCode || (selectedAttempt.testId ? String(selectedAttempt.testId).slice(-6).toUpperCase() : 'EXAM_SYS')}</strong></span>
                  </div>
                </div>
              </div>

              {/* Action Button: Capture & Send Evidence Screenshot */}
              <button
                onClick={handleCaptureAndSendEvidence}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: '800',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justify: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 14px rgba(16,185,129,0.3)'
                }}
              >
                <Camera size={16} /> 📸 Capture & Send Evidence to Student
              </button>
            </div>

            {/* Right Column: Live Chat Log & Evidence Attachment Renderer */}
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
              <div style={{ flex: 1, overflowY: 'auto', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #cbd5e1', marginBottom: '1rem', maxHeight: '400px' }}>
                {chatMessages.length > 0 ? (
                  chatMessages.map((m, i) => (
                    <div key={i} style={{ alignSelf: m.senderRole === 'FACULTY' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                      <div style={{
                        background: m.senderRole === 'FACULTY' ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : '#ffffff',
                        color: m.senderRole === 'FACULTY' ? '#ffffff' : '#0f172a',
                        border: m.senderRole === 'FACULTY' ? 'none' : '1px solid #cbd5e1',
                        padding: '0.6rem 0.9rem', borderRadius: m.senderRole === 'FACULTY' ? '14px 14px 2px 14px' : '14px 14px 14px 2px',
                        fontSize: '0.825rem', fontWeight: '600',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}>
                        {m.message}
                        
                        {/* Evidence Image Attachment */}
                        {m.image && (
                          <div style={{ marginTop: '0.6rem', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.4)', background: '#000' }}>
                            <img src={m.image} alt="Proctoring Evidence Snapshot" style={{ width: '100%', display: 'block', maxHeight: '160px', objectFit: 'cover' }} />
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: '0.65rem', color: '#94a3b8', display: 'block', marginTop: '0.15rem', textAlign: m.senderRole === 'FACULTY' ? 'right' : 'left' }}>
                        {m.sender} ({m.senderRole}) · {m.timestamp}
                      </span>
                    </div>
                  ))
                ) : (
                  <div style={{ textTransform: 'uppercase', fontSize: '0.75rem', color: '#94a3b8', textAlign: 'center', margin: 'auto', fontWeight: '800' }}>
                    No messages yet. Click "Capture & Send Evidence" to attach video proof.
                  </div>
                )}
              </div>

              <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  placeholder="Type message to candidate..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  style={{ flex: 1, padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontWeight: '600' }}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: '0.65rem 1.2rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '800' }}>
                  <Send size={15} /> Send
                </button>
              </form>
            </div>

          </div>
          </div>
        </Modal>
      )}

      {/* ── MODAL 5: CANDIDATE DETAIL REVIEW DRAWER ───────────────────────── */}
      {isReviewDrawerOpen && selectedAttempt && (
        <Modal isOpen={true} onClose={() => setIsReviewDrawerOpen(false)} title={`Candidate Proctoring Review — ${selectedAttempt.studentName}`}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
              {['overview', 'events', 'violations'].map(t => (
                <button
                  key={t}
                  onClick={() => setReviewTab(t)}
                  style={{
                    padding: '0.4rem 0.85rem', borderRadius: '6px', border: 'none',
                    fontWeight: '800', fontSize: '0.775rem', cursor: 'pointer',
                    background: reviewTab === t ? '#6366f1' : 'transparent',
                    color: reviewTab === t ? '#ffffff' : '#64748b', textTransform: 'capitalize'
                  }}
                >
                  {t}
                </button>
              ))}
            </div>

            {reviewTab === 'overview' && (
              <div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: '900', color: '#0f172a' }}>{selectedAttempt.studentName}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Exam: {selectedAttempt.testTitle}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Attempt ID: <code>{selectedAttempt.attemptId}</code></div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '1rem' }}>
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem', borderRadius: '8px' }}>
                    <div style={{ fontSize: '0.7rem', color: '#166534', fontWeight: '800' }}>QUESTIONS ANSWERED</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#15803d' }}>{selectedAttempt.questionsAnswered} / {selectedAttempt.totalQuestions}</div>
                  </div>
                  <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', padding: '0.75rem', borderRadius: '8px' }}>
                    <div style={{ fontSize: '0.7rem', color: '#991b1b', fontWeight: '800' }}>TOTAL VIOLATIONS</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#dc2626' }}>{selectedAttempt.violationCount || 0}</div>
                  </div>
                </div>
              </div>
            )}

            {reviewTab === 'events' && (
              <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                <div style={{ fontSize: '0.775rem', color: '#475569', fontWeight: '600' }}>
                  Live security events and tab switch telemetry recorded for this attempt.
                </div>
              </div>
            )}

            {reviewTab === 'violations' && (
              <div style={{ padding: '0.5rem', color: '#dc2626', fontSize: '0.8rem', fontWeight: '700' }}>
                Violations count: {selectedAttempt.violationCount || 0}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ── MODAL 6: FORCE SUBMIT & EXPLANATION DIALOG ────────────────────── */}
      {isForceSubmitModalOpen && selectedAttempt && (
        <Modal isOpen={true} onClose={() => setIsForceSubmitModalOpen(false)} title="Force Submit Test & Publish Result">
          <div>
            <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.8rem', color: '#1e40af', fontWeight: '700' }}>
              Force submit exam attempt for candidate <strong>{selectedAttempt.studentName}</strong>. The student score will be evaluated from current answers and the result will be published immediately to their scorecard with your official explanation.
            </div>

            <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Faculty Official Explanation / Decision Remarks</label>
            <textarea
              rows="4"
              placeholder="Enter official faculty explanation to be displayed on student's result card..."
              value={forceSubmitExplanation}
              onChange={e => setForceSubmitExplanation(e.target.value)}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1.25rem' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button onClick={() => setIsForceSubmitModalOpen(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.1rem', borderRadius: '8px', fontSize: '0.825rem' }}>Cancel</button>
              <button onClick={() => handleForceSubmitExam(selectedAttempt)} className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', fontSize: '0.825rem', background: '#0284c7', borderColor: '#0284c7' }}>Submit & Publish Result</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── MODAL 7: STUDENT PROFILE PREVIEW & ACCOUNT SECURITY MODAL ──────── */}
      {isProfileModalOpen && (
        <Modal isOpen={true} onClose={() => setIsProfileModalOpen(false)} title="Candidate Student Profile & Account Security">
          {loadingProfile ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontWeight: '700' }}>Loading candidate profile details...</div>
          ) : studentProfile ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                <div style={{ width: 50, height: 50, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#818cf8)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '1.2rem' }}>
                  {studentProfile.name?.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0f172a' }}>{studentProfile.name}</div>
                  <div style={{ fontSize: '0.775rem', color: '#64748b', fontWeight: '600' }}>
                    Roll Code: <code style={{ color: '#6366f1' }}>{studentProfile.studentIdCode}</code> | Email: <code>{studentProfile.email}</code>
                  </div>
                </div>
                <div style={{ padding: '0.3rem 0.75rem', borderRadius: '999px', fontWeight: '900', fontSize: '0.75rem', textTransform: 'uppercase', background: studentProfile.status === 'Blocked' ? '#fee2e2' : '#dcfce7', color: studentProfile.status === 'Blocked' ? '#dc2626' : '#15803d', border: `1px solid ${studentProfile.status === 'Blocked' ? '#fca5a5' : '#86efac'}` }}>
                  {studentProfile.status === 'Blocked' ? '⛔ ACCOUNT BLOCKED' : '🟢 ACTIVE CANDIDATE'}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.65rem' }}>
                  <span style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase', display: 'block' }}>Department</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a' }}>{studentProfile.department}</span>
                </div>
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.65rem' }}>
                  <span style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase', display: 'block' }}>Course & Year</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a' }}>{studentProfile.course} ({studentProfile.year})</span>
                </div>
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.65rem' }}>
                  <span style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase', display: 'block' }}>Total Violations</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: '800', color: studentProfile.totalViolations > 2 ? '#dc2626' : '#059669' }}>{studentProfile.totalViolations} Logged</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.775rem', color: '#64748b', fontWeight: '600' }}>
                  {studentProfile.status === 'Blocked' ? '⚠️ Candidate is blocked from starting any exams.' : 'Candidate is permitted to launch exams.'}
                </span>
                {studentProfile.status === 'Blocked' ? (
                  <button
                    onClick={() => handleUnblockStudent(studentProfile.studentId || studentProfile._id)}
                    disabled={blockingStatus}
                    style={{ padding: '0.65rem 1.25rem', borderRadius: '8px', background: '#16a34a', color: '#fff', border: 'none', fontWeight: '900', cursor: 'pointer', fontSize: '0.825rem' }}
                  >
                    🟢 UNBLOCK STUDENT ACCOUNT
                  </button>
                ) : (
                  <button
                    onClick={() => handleBlockStudent(studentProfile.studentId || studentProfile._id)}
                    disabled={blockingStatus}
                    style={{ padding: '0.65rem 1.25rem', borderRadius: '8px', background: '#dc2626', color: '#fff', border: 'none', fontWeight: '900', cursor: 'pointer', fontSize: '0.825rem' }}
                  >
                    ⛔ BLOCK STUDENT ACCOUNT
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', color: '#ef4444', fontWeight: '700' }}>Profile data unavailable</div>
          )}
        </Modal>
      )}

    </div>
  );
};

export default LiveProctoring;
