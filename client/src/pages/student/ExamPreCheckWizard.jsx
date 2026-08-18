import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import { WaitingForApprovalPage } from './ExamInterface';
import {
  ShieldCheck, Camera, Mic, Monitor, Maximize, Wifi, Clock, AlertTriangle,
  CheckCircle, XCircle, ChevronRight, Lock, BookOpen, User, Building, FileText, Send, Globe,
  Loader2, ArrowLeft, Play, RefreshCw, Maximize2
} from 'lucide-react';

/* ─── Modern White Glassmorphism CSS Styles ───────────────────────────────── */
const GLOBAL_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', sans-serif; background: #f1f5f9; }

  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes live-pulse {
    0%, 100% { opacity: 1; }
    50%       { opacity: 0.4; }
  }

  .glass-card-light {
    background: rgba(255, 255, 255, 0.82);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    border: 1px solid rgba(255, 255, 255, 0.95);
    border-radius: 24px;
    box-shadow: 0 25px 60px rgba(15, 23, 42, 0.08), 0 4px 16px rgba(0, 0, 0, 0.02);
  }

  .glass-inner-light {
    background: rgba(248, 250, 252, 0.75);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(226, 232, 240, 0.9);
    border-radius: 16px;
  }

  .btn-primary-glow {
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    border: none;
    border-radius: 14px;
    color: #ffffff;
    font-weight: 800;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
    box-shadow: 0 8px 24px rgba(99, 102, 241, 0.35);
  }
  .btn-primary-glow:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 12px 32px rgba(99, 102, 241, 0.45);
  }
  .btn-primary-glow:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }

  .btn-glass-light {
    background: rgba(255, 255, 255, 0.9);
    border: 1px solid #cbd5e1;
    border-radius: 14px;
    color: #334155;
    font-weight: 700;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    transition: background 0.2s ease, border-color 0.2s ease;
  }
  .btn-glass-light:hover {
    background: #ffffff;
    border-color: #94a3b8;
    color: #0f172a;
  }

  .check-row-light {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.9rem 1.1rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }
  .check-row-light:hover {
    border-color: #c7d2fe;
    box-shadow: 0 4px 12px rgba(99,102,241,0.06);
  }

  .metric-card-light {
    background: rgba(255, 255, 255, 0.9);
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    padding: 1.25rem 1rem;
    text-align: center;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.02);
    transition: transform 0.2s ease, border-color 0.2s ease;
  }
  .metric-card-light:hover {
    transform: translateY(-3px);
    border-color: #a5b4fc;
    box-shadow: 0 8px 24px rgba(99, 102, 241, 0.12);
  }
`;

const formatCountdown = (ms) => {
  if (ms <= 0) return '00:00:00';
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((ms % (1000 * 60)) / 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

/* ─── Status badge helper ──────────────────────────────────────────────────── */
const StatusBadge = ({ status }) => {
  const configs = {
    passed:   { bg: '#dcfce7', border: '#86efac', color: '#15803d', label: '✓ Passed'  },
    failed:   { bg: '#fee2e2', border: '#fca5a5', color: '#dc2626', label: '✗ Failed'  },
    checking: { bg: '#e0e7ff', border: '#c7d2fe', color: '#4338ca', label: 'Checking…' },
    pending:  { bg: '#f1f5f9', border: '#cbd5e1', color: '#64748b', label: 'Pending'   },
  };
  const c = configs[status] || configs.pending;
  return (
    <span style={{
      background: c.bg, border: `1px solid ${c.border}`, color: c.color,
      padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '800',
      display: 'inline-flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap'
    }}>
      {status === 'checking' && (
        <span style={{ width: 8, height: 8, borderRadius: '50%', border: '2px solid #4338ca', borderTopColor: 'transparent', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
      )}
      {c.label}
    </span>
  );
};

/* ─── Robust & Flicker-Free Camera Preview Component ──────────────────────── */
const CameraPreview = React.memo(({ isPassed }) => {
  const localVideoRef = useRef(null);
  const [hasStream, setHasStream] = useState(!!window.__examCamStream);

  useEffect(() => {
    const bindStream = () => {
      const activeStream = window.__examCamStream;
      if (activeStream) {
        if (!hasStream) setHasStream(true);
        if (localVideoRef.current && localVideoRef.current.srcObject !== activeStream) {
          localVideoRef.current.srcObject = activeStream;
          localVideoRef.current.play().catch(() => {});
        }
      }
    };

    bindStream();
    const interval = setInterval(bindStream, 300);
    return () => clearInterval(interval);
  }, [hasStream]);

  const active = isPassed || hasStream || !!window.__examCamStream;

  return (
    <div style={{
      width: '100%',
      height: '190px',
      background: '#0b0f19',
      borderRadius: '16px',
      overflow: 'hidden',
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      justify: 'center',
      border: active ? '1px solid #c7d2fe' : '1px solid #e2e8f0',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)',
      isolation: 'isolate'
    }}>
      <video
        ref={localVideoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scaleX(-1) translateZ(0)',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
          display: active ? 'block' : 'none'
        }}
      />

      {!active && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: '#94a3b8', fontSize: '0.825rem', textAlign: 'center', padding: '1rem', background: '#0f172a' }}>
          <Camera size={30} color="#818cf8" />
          <div>
            <strong style={{ color: '#ffffff', display: 'block', marginBottom: '0.2rem', fontSize: '0.875rem' }}>Camera Offline</strong>
            Click 'Grant Camera' to enable live preview.
          </div>
        </div>
      )}

      {active && (
        <div style={{
          position: 'absolute',
          top: '0.65rem',
          left: '0.65rem',
          background: 'rgba(15, 23, 42, 0.85)',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '999px',
          padding: '0.25rem 0.7rem',
          fontSize: '0.7rem',
          fontWeight: '700',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          zIndex: 2
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399', animation: 'live-pulse 1.2s infinite' }} />
          Live Camera Feed
        </div>
      )}
    </div>
  );
});

/* ─── Main Component ───────────────────────────────────────────────────────── */
const ExamPreCheckWizard = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const socket = useContext(SocketContext);

  const [step, setStep] = useState(1);
  const [testData, setTestData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isTerminated, setIsTerminated] = useState(false);
  const [blockedAttemptId, setBlockedAttemptId] = useState(null);
  const [serverTime, setServerTime] = useState(new Date());
  const [countdownMs, setCountdownMs] = useState(0);
  const [instructionsRead, setInstructionsRead] = useState(false);

  const [checks, setChecks] = useState({
    browser: 'pending', camera: 'pending', mic: 'pending',
    screen: 'pending', fullscreen: 'pending', network: 'pending', session: 'pending'
  });

  const [camStream, setCamStream] = useState(null);
  const [micStream, setMicStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [micVolume, setMicVolume] = useState(0);
  const videoRef = useRef(null);
  const audioContextRef = useRef(null);
  const animFrameRef = useRef(null);
  const isStartingRef = useRef(false);

  /* Inject global styles once */
  useEffect(() => {
    const el = document.createElement('style');
    el.textContent = GLOBAL_STYLES;
    document.head.appendChild(el);
    return () => document.head.removeChild(el);
  }, []);

  useEffect(() => {
    if (!testData?.startDate) return;
    const timer = setInterval(() => {
      const now = new Date();
      setServerTime(now);
      setCountdownMs(Math.max(0, new Date(testData.startDate).getTime() - now.getTime()));
    }, 1000);
    return () => clearInterval(timer);
  }, [testData]);

  useEffect(() => {
    const handleFSChange = () => {
      setChecks(prev => ({ ...prev, fullscreen: document.fullscreenElement ? 'passed' : 'pending' }));
    };
    document.addEventListener('fullscreenchange', handleFSChange);
    return () => document.removeEventListener('fullscreenchange', handleFSChange);
  }, []);

  const fetchPreCheckDetails = async (signal) => {
    try {
      setLoading(true); setError(null);
      const res = await API.get(`/student/exams/${testId}/precheck`, { signal });
      if (signal?.aborted) return;
      const { test, serverTime: sTime, canStart } = res.data;
      setTestData(test);
      if (sTime) setServerTime(new Date(sTime));
      if (res.data.existingAttemptStatus === 'SUBMITTED' || res.data.existingAttemptStatus === 'AUTO_SUBMITTED') {
        setError('You have already attempted and submitted this examination. Reattempts are strictly not permitted.');
        return;
      }
      if (res.data.existingAttemptStatus === 'TERMINATED') {
        setIsTerminated(true);
        setBlockedAttemptId(res.data.attemptId || test?.attemptId || null);
        setError('Your exam has been terminated by the faculty. You cannot continue until your exam is resumed by an authorized faculty member.');
        return;
      }
      setIsTerminated(false);
      setTestData(prev => ({ ...prev, ...test, existingAttemptStatus: res.data.existingAttemptStatus }));
    } catch (err) {
      if (err.name === 'CanceledError' || err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
      setError(err.response?.data?.message || 'Failed to load examination details.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    const c = new AbortController();
    fetchPreCheckDetails(c.signal);
    return () => c.abort();
  }, [testId]);

  useEffect(() => {
    if (!socket || !testId) return;
    const handleSocketResume = () => {
      setIsTerminated(false);
      setError(null);
      fetchPreCheckDetails();
    };
    socket.on(`resume-exam-${testId}`, handleSocketResume);
    if (blockedAttemptId) socket.on(`resume-exam-${blockedAttemptId}`, handleSocketResume);
    socket.on('student-exam-resumed', handleSocketResume);

    return () => {
      socket.off(`resume-exam-${testId}`, handleSocketResume);
      if (blockedAttemptId) socket.off(`resume-exam-${blockedAttemptId}`, handleSocketResume);
      socket.off('student-exam-resumed', handleSocketResume);
    };
  }, [socket, testId, blockedAttemptId]);

  const runSystemChecks = async () => {
    setChecks({ browser:'checking', camera:'checking', mic:'checking', screen: screenStream?'passed':'pending', fullscreen: document.fullscreenElement?'passed':'pending', network:'checking', session:'checking' });
    await new Promise(r => setTimeout(r, 300));
    setChecks(prev => ({ ...prev, browser: ('mediaDevices' in navigator && 'getDisplayMedia' in navigator.mediaDevices) ? 'passed' : 'failed' }));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCamStream(stream);
      window.__examCamStream = stream;
      setChecks(prev => ({ ...prev, camera: 'passed' }));
    } catch (_) { setChecks(prev => ({ ...prev, camera: 'failed' })); }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicStream(audioStream);
      setupAudioMeter(audioStream);
      setChecks(prev => ({ ...prev, mic: 'passed' }));
    } catch (_) { setChecks(prev => ({ ...prev, mic: 'failed' })); }
    setChecks(prev => ({ ...prev, network: navigator.onLine?'passed':'failed', session:'passed', screen: screenStream?'passed':'pending', fullscreen: document.fullscreenElement?'passed':'pending' }));
  };

  /* Throttled Audio Meter — zero flickering */
  const setupAudioMeter = (stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx(); audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      audioCtx.createMediaStreamSource(stream).connect(analyser);
      analyser.fftSize = 64;
      const arr = new Uint8Array(analyser.frequencyBinCount);
      let lastTime = 0;
      const tick = (time) => {
        if (time - lastTime > 120) {
          lastTime = time;
          analyser.getByteFrequencyData(arr);
          let s = 0; for (let i = 0; i < arr.length; i++) s += arr[i];
          const newVol = Math.min(100, Math.round((s / arr.length / 128) * 100));
          setMicVolume(prev => (Math.abs(prev - newVol) > 2 ? newVol : prev));
        }
        animFrameRef.current = requestAnimationFrame(tick);
      };
      animFrameRef.current = requestAnimationFrame(tick);
    } catch (_) {}
  };

  const requestScreenShare = async () => {
    try {
      setChecks(prev => ({ ...prev, screen: 'checking' }));
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'monitor' } });
      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings ? track.getSettings() : {};
      if (settings.displaySurface && settings.displaySurface !== 'monitor') {
        alert('Security Policy: You MUST share your ENTIRE SCREEN (Monitor), not a single tab or window.');
        track.stop(); setChecks(prev => ({ ...prev, screen: 'failed' })); return;
      }
      track.onended = () => { setChecks(prev => ({ ...prev, screen: 'failed' })); setScreenStream(null); window.__examScreenStream = null; };
      setScreenStream(stream); window.__examScreenStream = stream;
      setChecks(prev => ({ ...prev, screen: 'passed' }));
    } catch (_) { setChecks(prev => ({ ...prev, screen: 'failed' })); }
  };

  const requestFullscreenCheck = async () => {
    try {
      setChecks(prev => ({ ...prev, fullscreen: 'checking' }));
      if (!document.fullscreenElement && document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      setChecks(prev => ({ ...prev, fullscreen: 'passed' }));
    } catch (_) { setChecks(prev => ({ ...prev, fullscreen: 'failed' })); }
  };

  const allMandatoryChecksPassed = ['browser','camera','mic','screen','fullscreen','network'].every(k => checks[k] === 'passed');

  const handleStartExam = async () => {
    if (isStartingRef.current) return; isStartingRef.current = true;
    try {
      setLoading(true);
      if (camStream) window.__examCamStream = camStream;
      if (micStream) window.__examMicStream = micStream;
      if (screenStream) window.__examScreenStream = screenStream;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      navigate(`/student/exam/${testId}`);
    } catch (_) { isStartingRef.current = false; setLoading(false); }
  };

  const isLive = testData?.startDate
    ? new Date() >= new Date(testData.startDate) && new Date() <= new Date(testData.endDate || new Date(new Date(testData.startDate).getTime() + (testData.durationMinutes || 60) * 60000))
    : false;

  /* ── Shared Page Shell (Clean White Glass Aesthetic) ── */
  const Shell = ({ children }) => (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #f0f4ff 0%, #e2e8f0 45%, #edf2f7 100%)',
      padding: '2.5rem 1.5rem',
      fontFamily: "'Inter', sans-serif",
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Subtle ambient light glowing circles */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '-10%', left: '-5%', width: '550px', height: '550px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)' }} />
        <div style={{ position: 'absolute', bottom: '-10%', right: '-5%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%)' }} />
      </div>

      <div style={{ maxWidth: '860px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
        {/* Top Brand & Candidate Capsule Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ width: 38, height: 38, borderRadius: '12px', background: 'linear-gradient(135deg,#6366f1,#4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}>
              <ShieldCheck size={22} color="#ffffff" />
            </div>
            <span style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', letterSpacing: '0.02em' }}>
              EXAM<span style={{ color: '#6366f1' }}>SHIELD</span>
            </span>
          </div>

          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', background: 'rgba(255,255,255,0.85)', border: '1px solid rgba(226,232,240,0.9)', borderRadius: '999px', padding: '0.4rem 0.9rem 0.4rem 0.5rem', boxShadow: '0 4px 14px rgba(0,0,0,0.03)', backdropFilter: 'blur(10px)' }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <User size={14} color="#ffffff" />
              </div>
              <span style={{ fontSize: '0.825rem', fontWeight: '800', color: '#1e293b' }}>{user.name}</span>
            </div>
          )}
        </div>

        {/* Step Progress Stepper Bar */}
        <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255, 255, 255, 0.95)', borderRadius: '20px', padding: '1.1rem 2rem', marginBottom: '1.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 10px 30px rgba(15,23,42,0.04)' }}>
          {[{ num: 1, label: 'Overview' }, { num: 2, label: 'Instructions' }, { num: 3, label: 'System Check' }, { num: 4, label: 'Confirmation' }].map((st, i) => (
            <div key={st.num} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <div style={{
                width: 34, height: 34, borderRadius: '50%',
                background: step === st.num ? 'linear-gradient(135deg,#6366f1,#4f46e5)' : step > st.num ? '#10b981' : '#f1f5f9',
                color: step >= st.num ? '#ffffff' : '#64748b',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: '900', fontSize: '0.875rem',
                boxShadow: step === st.num ? '0 0 0 4px rgba(99,102,241,0.2), 0 4px 14px rgba(99,102,241,0.35)' : 'none',
                transition: 'all 0.25s ease',
                flexShrink: 0
              }}>
                {step > st.num ? '✓' : st.num}
              </div>
              <span style={{ fontSize: '0.825rem', fontWeight: step === st.num ? '800' : '600', color: step === st.num ? '#0f172a' : step > st.num ? '#15803d' : '#64748b', whiteSpace: 'nowrap' }}>
                {st.label}
              </span>
              {i < 3 && <ChevronRight size={15} color="#cbd5e1" style={{ marginLeft: '0.5rem', flexShrink: 0 }} />}
            </div>
          ))}
        </div>

        {children}
      </div>
    </div>
  );

  /* ── Loading View ── */
  if (loading || !testData) return (
    <Shell>
      <div className="glass-card-light" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
        <div style={{ width: 50, height: 50, borderRadius: '50%', border: '3.5px solid #c7d2fe', borderTopColor: '#6366f1', animation: 'spin 0.8s linear infinite', margin: '0 auto 1.5rem auto' }} />
        <h3 style={{ color: '#0f172a', fontWeight: '800', fontSize: '1.15rem', marginBottom: '0.4rem' }}>Loading Examination Session</h3>
        <p style={{ color: '#64748b', fontSize: '0.875rem' }}>Verifying your credentials and proctoring parameters…</p>
      </div>
    </Shell>
  );

  if (isTerminated) {
    return (
      <WaitingForApprovalPage
        testId={testId}
        blockedAttemptId={blockedAttemptId || testId}
        socket={socket}
        user={user}
        onApproved={() => {
          setIsTerminated(false);
          setError(null);
          fetchPreCheckDetails();
        }}
        onReturnDashboard={() => navigate('/student/dashboard')}
      />
    );
  }

  /* ── Error View ── */
  if (error) return (
    <Shell>
      <div className="glass-card-light" style={{ padding: '3rem 2.5rem', textAlign: 'center' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fef2f2', border: '1px solid #fca5a5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
          <AlertTriangle size={32} color="#dc2626" />
        </div>
        <h2 style={{ color: '#0f172a', fontWeight: '900', fontSize: '1.45rem', marginBottom: '0.5rem' }}>Access Restricted</h2>
        <p style={{ color: '#475569', fontSize: '0.925rem', marginBottom: '2rem', lineHeight: 1.6 }}>{error}</p>
        <div style={{ display: 'flex', gap: '0.85rem', justifyContent: 'center' }}>
          <button className="btn-primary-glow" style={{ padding: '0.75rem 1.6rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            onClick={() => { setError(null); setLoading(true); const c = new AbortController(); fetchPreCheckDetails(c.signal); }}>
            <RefreshCw size={15} /> Retry Access
          </button>
          <button className="btn-glass-light" style={{ padding: '0.75rem 1.6rem', fontSize: '0.875rem' }} onClick={() => navigate('/student/dashboard')}>
            Return to Dashboard
          </button>
        </div>
      </div>
    </Shell>
  );

  /* ════════════════════════════════════════════════════════════════
     STEP 1 — EXAM OVERVIEW (Light Glass Theme)
  ════════════════════════════════════════════════════════════════ */
  if (step === 1) return (
    <Shell>
      <div className="glass-card-light" style={{ padding: '2.5rem' }}>
        {/* Header Title Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '1px solid #e2e8f0' }}>
          <div>
            <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '0.28rem 0.85rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.06em', border: '1px solid #c7d2fe' }}>
              {testData.subject}
            </span>
            <h1 style={{ fontSize: '2.1rem', fontWeight: '900', color: '#0f172a', margin: '0.65rem 0 0.35rem 0', lineHeight: 1.2 }}>{testData.testName}</h1>
            <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <Building size={15} color="#6366f1" /> {testData.instituteName}
              <span style={{ color: '#cbd5e1' }}>•</span>
              <User size={15} color="#6366f1" /> {testData.facultyName || 'Faculty Proctor'}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{
              background: isLive ? '#dcfce7' : '#fffbeb',
              color: isLive ? '#15803d' : '#b45309',
              border: `1px solid ${isLive ? '#86efac' : '#fde68a'}`,
              padding: '0.35rem 0.95rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: '800',
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
            }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: isLive ? '#16a34a' : '#d97706', animation: 'live-pulse 1.5s infinite' }} />
              {isLive ? 'LIVE NOW' : 'UPCOMING'}
            </span>
            {!isLive && countdownMs > 0 && (
              <div style={{ marginTop: '0.5rem', fontFamily: 'monospace', fontSize: '1rem', color: '#4f46e5', fontWeight: '800' }}>
                Starts in: {formatCountdown(countdownMs)}
              </div>
            )}
          </div>
        </div>

        {/* Metrics Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
          {[
            { label: 'Duration',         val: `${testData.durationMinutes} Mins`, icon: <Clock size={22} color="#6366f1" /> },
            { label: 'Total Questions',  val: testData.questionCount,             icon: <BookOpen size={22} color="#10b981" /> },
            { label: 'Total Marks',      val: `${testData.totalMarks} Marks`,     icon: <FileText size={22} color="#f59e0b" /> },
            { label: 'Passing Criteria', val: `${testData.passingPercentage}% Marks`,   icon: <CheckCircle size={22} color="#8b5cf6" /> }
          ].map((m, i) => (
            <div className="metric-card-light" key={i}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem' }}>{m.icon}</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#0f172a' }}>{m.val}</div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', marginTop: '0.15rem' }}>{m.label}</div>
            </div>
          ))}
        </div>

        {/* Proctoring Requirements Panel */}
        <div className="glass-inner-light" style={{ padding: '1.4rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Lock size={15} color="#4338ca" />
            <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#3730a3', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              MANDATORY REMOTE PROCTORING REQUIREMENTS
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            {[
              { label: 'Webcam Monitoring',            req: testData.securityConfig?.cameraRequired,      icon: <Camera size={16} /> },
              { label: 'Audio & Microphone Monitoring',req: testData.securityConfig?.micRequired,         icon: <Mic size={16} /> },
              { label: 'Entire Screen Share Enforcement',req: testData.securityConfig?.screenShareRequired, icon: <Monitor size={16} /> },
              { label: 'Strict Fullscreen Lock Mode',  req: testData.securityConfig?.fullScreenRequired,  icon: <Maximize size={16} /> }
            ].map((sec, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.6rem 0.85rem', borderRadius: '10px', background: '#ffffff', border: '1px solid #cbd5e1' }}>
                <span style={{ color: sec.req ? '#10b981' : '#cbd5e1' }}>{sec.icon}</span>
                <span style={{ fontSize: '0.825rem', fontWeight: '600', color: sec.req ? '#0f172a' : '#94a3b8' }}>
                  {sec.label}: <strong style={{ color: sec.req ? '#15803d' : '#94a3b8' }}>{sec.req ? 'Required ✓' : 'Optional'}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA Button */}
        <button
          className="btn-primary-glow"
          onClick={() => setStep(2)}
          disabled={!isLive}
          style={{ width: '100%', padding: '1rem', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
        >
          {isLive ? <><Play size={18} /> Proceed to Instructions →</> : 'Waiting for Examination Window to Open…'}
        </button>
      </div>
    </Shell>
  );

  /* ════════════════════════════════════════════════════════════════
     STEP 2 — INSTRUCTIONS (Light Glass Theme)
  ════════════════════════════════════════════════════════════════ */
  if (step === 2) return (
    <Shell>
      <div className="glass-card-light" style={{ padding: '2.5rem' }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.4rem' }}>Before You Begin Examination</h2>
        <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '2rem' }}>
          Please read all examination regulations carefully before proceeding to system compatibility verification.
        </p>

        <div className="glass-inner-light" style={{ padding: '0.5rem 0', marginBottom: '1.75rem' }}>
          {[
            { icon: '👁️', rule: 'Keep your face fully visible to the webcam at all times.' },
            { icon: '🎙️', rule: 'Grant continuous camera and microphone permissions when requested.' },
            { icon: '🖥️', rule: 'Share your ENTIRE SCREEN (Monitor) when prompted — not a single tab or window.' },
            { icon: '⛶',  rule: 'Maintain the examination window in FULLSCREEN mode throughout the test.' },
            { icon: '🚫', rule: 'Do not switch tabs, minimize windows, or open other applications.' },
            { icon: '📵', rule: 'Do not attempt to close the browser or use additional devices/monitors.' },
            { icon: '📶', rule: 'Ensure a stable, high-speed internet connection throughout the test.' },
            { icon: '💾', rule: 'Unsaved answers automatically sync with the server every second.' }
          ].map((item, i, arr) => (
            <div key={i} style={{ display: 'flex', gap: '0.9rem', padding: '0.85rem 1.25rem', borderBottom: i < arr.length - 1 ? '1px solid #e2e8f0' : 'none', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '1.1rem', marginTop: '0.05rem', flexShrink: 0 }}>{item.icon}</span>
              <span style={{ fontSize: '0.875rem', color: '#334155', fontWeight: '600', lineHeight: 1.5 }}>{item.rule}</span>
            </div>
          ))}
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', cursor: 'pointer', padding: '1rem 1.25rem', background: instructionsRead ? '#eef2ff' : '#ffffff', border: `1px solid ${instructionsRead ? '#c7d2fe' : '#cbd5e1'}`, borderRadius: '12px', marginBottom: '1.75rem', transition: 'background 0.2s ease' }}>
          <input type="checkbox" checked={instructionsRead} onChange={e => setInstructionsRead(e.target.checked)} style={{ width: 20, height: 20, accentColor: '#6366f1', cursor: 'pointer', flexShrink: 0 }} />
          <span style={{ fontSize: '0.875rem', fontWeight: '700', color: instructionsRead ? '#3730a3' : '#475569', lineHeight: 1.5 }}>
            I have read, understood, and agree to abide by all examination instructions & security policies.
          </span>
        </label>

        <div style={{ display: 'flex', gap: '0.85rem' }}>
          <button className="btn-glass-light" onClick={() => setStep(1)} style={{ flex: 1, padding: '0.9rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
            <ArrowLeft size={16} /> Back
          </button>
          <button className="btn-primary-glow" onClick={() => { setStep(3); runSystemChecks(); }} disabled={!instructionsRead}
            style={{ flex: 2, padding: '0.9rem', fontSize: '0.9rem' }}>
            Proceed to System Compatibility Check →
          </button>
        </div>
      </div>
    </Shell>
  );

  /* ════════════════════════════════════════════════════════════════
     STEP 3 — SYSTEM COMPATIBILITY CHECK (Light Glass Theme)
  ════════════════════════════════════════════════════════════════ */
  if (step === 3) return (
    <Shell>
      <div className="glass-card-light" style={{ padding: '2.5rem' }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.4rem' }}>System Compatibility Checklist</h2>
        <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '2rem' }}>
          Verify your hardware, browser permissions, and screen sharing before starting.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>

          {/* Left Column: Interactive Check Items */}
          <div className="glass-inner-light" style={{ padding: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {[
              { key: 'browser',    label: 'Supported Browser Engine',     icon: <Globe size={18} />,     action: null,                btnLabel: null },
              { key: 'camera',     label: 'Webcam Device Connected',      icon: <Camera size={18} />,    action: runSystemChecks,     btnLabel: 'Grant Camera' },
              { key: 'mic',        label: 'Microphone Device Connected',  icon: <Mic size={18} />,       action: runSystemChecks,     btnLabel: 'Grant Mic' },
              { key: 'screen',     label: 'Entire Screen Share (Monitor)',icon: <Monitor size={18} />,   action: requestScreenShare,  btnLabel: '🖥️ Click to Share Screen' },
              { key: 'fullscreen', label: 'Fullscreen Mode Active',       icon: <Maximize size={18} />,  action: requestFullscreenCheck, btnLabel: '⛶ Click for Fullscreen' },
              { key: 'network',    label: 'Network Connection Stable',    icon: <Wifi size={18} />,      action: null,                btnLabel: null }
            ].map(item => {
              const status = checks[item.key] || 'pending';
              return (
                <div key={item.key} className="check-row-light">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span style={{ color: '#6366f1' }}>{item.icon}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#0f172a' }}>{item.label}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <StatusBadge status={status} />
                    {(status === 'pending' || status === 'failed') && item.action && (
                      <button onClick={item.action} style={{
                        fontSize: '0.725rem', padding: '0.3rem 0.75rem', borderRadius: '8px', border: 'none', fontWeight: '800', cursor: 'pointer', fontFamily: 'Inter,sans-serif',
                        background: status === 'failed' ? '#fee2e2' : 'linear-gradient(135deg,#6366f1,#4f46e5)',
                        color: status === 'failed' ? '#dc2626' : '#ffffff',
                        boxShadow: status === 'failed' ? 'none' : '0 2px 8px rgba(99,102,241,0.25)'
                      }}>
                        {status === 'failed' ? '🔄 Retry' : item.btnLabel || 'Grant Access'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Live Camera & Mic Preview Box */}
          <div className="glass-inner-light" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Camera size={15} color="#6366f1" />
                <span>Webcam & Audio Preview</span>
              </div>
              <CameraPreview isPassed={checks.camera === 'passed'} />
            </div>

            {/* Live Mic Volume Level Bar */}
            <div style={{ marginTop: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}><Mic size={12} /> Microphone Input Volume</span>
                <span style={{ color: micVolume > 10 ? '#15803d' : '#94a3b8' }}>{micVolume}% Level</span>
              </div>
              <div style={{ background: '#e2e8f0', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                <div style={{ width: `${micVolume}%`, height: '100%', background: 'linear-gradient(90deg,#10b981,#059669)', transition: 'width 0.1s linear', borderRadius: '999px' }} />
              </div>
            </div>

            {/* Screen Share Status Bar */}
            <div style={{ marginTop: '1rem', padding: '0.65rem 0.85rem', borderRadius: '10px', background: checks.screen === 'passed' ? '#dcfce7' : '#ffffff', border: `1px solid ${checks.screen === 'passed' ? '#86efac' : '#cbd5e1'}`, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Monitor size={15} color={checks.screen === 'passed' ? '#15803d' : '#64748b'} />
              <span style={{ fontSize: '0.775rem', fontWeight: '700', color: checks.screen === 'passed' ? '#15803d' : '#64748b' }}>
                {checks.screen === 'passed' ? '✓ Entire screen shared' : 'Screen share not yet enabled'}
              </span>
            </div>
          </div>
        </div>

        {!allMandatoryChecksPassed && (
          <div style={{ padding: '0.85rem 1.1rem', borderRadius: '12px', background: '#fffbeb', border: '1px solid #fde68a', color: '#b45309', fontSize: '0.825rem', fontWeight: '700', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <AlertTriangle size={16} /> Complete all required system checks above before proceeding to the final confirmation step.
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.85rem' }}>
          <button className="btn-glass-light" onClick={() => setStep(2)} style={{ flex: 1, padding: '0.9rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
            <ArrowLeft size={16} /> Back
          </button>
          <button
            className="btn-primary-glow"
            onClick={() => setStep(4)}
            disabled={!allMandatoryChecksPassed}
            style={{ flex: 2, padding: '0.9rem', fontSize: '0.9rem', background: allMandatoryChecksPassed ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : undefined, boxShadow: allMandatoryChecksPassed ? '0 8px 24px rgba(16,185,129,0.35)' : undefined }}
          >
            Proceed to Final Confirmation →
          </button>
        </div>
      </div>
    </Shell>
  );

  /* ════════════════════════════════════════════════════════════════
     STEP 4 — FINAL EXAM CONFIRMATION (Light Glass Theme)
  ════════════════════════════════════════════════════════════════ */
  return (
    <Shell>
      <div className="glass-card-light" style={{ padding: '3rem 2.5rem', textAlign: 'center' }}>
        {/* Shield Icon Badge */}
        <div style={{ width: 76, height: 76, borderRadius: '50%', background: 'linear-gradient(135deg, #dcfce7, #bbf7d0)', border: '2px solid #86efac', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto', boxShadow: '0 8px 24px rgba(16,185,129,0.2)' }}>
          <ShieldCheck size={42} color="#15803d" />
        </div>

        <h2 style={{ fontSize: '1.85rem', fontWeight: '900', color: '#0f172a', margin: '0 0 0.4rem 0' }}>
          {testData.existingAttemptStatus === 'IN_PROGRESS' ? 'Faculty Approved Resumption — Re-Enter Test?' : 'Ready to Start Examination?'}
        </h2>
        <p style={{ color: '#64748b', fontSize: '0.925rem', marginBottom: '2rem', maxWidth: '480px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
          {testData.existingAttemptStatus === 'IN_PROGRESS'
            ? 'All hardware, camera, and environment checkpoints passed. Your faculty proctor authorized session resumption.'
            : 'All hardware, browser, and security checks have passed. Once you click Start Examination, your session will be locked.'}
        </p>

        {/* Candidate & Test Details Summary */}
        <div className="glass-inner-light" style={{ padding: '1.5rem', textAlign: 'left', marginBottom: '2rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
          <div>
            <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Candidate Name</div>
            <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a' }}>{user?.name}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Examination</div>
            <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#4338ca' }}>{testData.testName}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Allocated Duration</div>
            <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a' }}>{testData.durationMinutes} Minutes</div>
          </div>
          <div>
            <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Question Snapshot</div>
            <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a' }}>{testData.questionCount} Questions</div>
          </div>
        </div>

        {/* Security Parameters Confirmed */}
        <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '2rem' }}>
          {['Camera Active', 'Mic Active', 'Screen Shared', 'Fullscreen Locked', 'Session Secured'].map(tag => (
            <span key={tag} style={{ background: '#dcfce7', border: '1px solid #86efac', color: '#15803d', padding: '0.25rem 0.8rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <CheckCircle size={12} /> {tag}
            </span>
          ))}
        </div>

        <button
          onClick={handleStartExam}
          className="btn-primary-glow"
          style={{
            width: '100%',
            padding: '1.1rem',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            color: '#ffffff',
            fontSize: '1.05rem',
            fontWeight: '900',
            cursor: 'pointer',
            boxShadow: '0 10px 30px rgba(16,185,129,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem'
          }}
        >
          🚀 {testData.existingAttemptStatus === 'IN_PROGRESS' ? 'RE-ENTER & RESUME EXAMINATION NOW' : 'START EXAMINATION NOW'}
        </button>
        <p style={{ marginTop: '1rem', fontSize: '0.75rem', color: '#94a3b8', fontWeight: '600' }}>
          By starting, you confirm you are in a quiet, well-lit environment with no assistance.
        </p>
      </div>
    </Shell>
  );
};

export default ExamPreCheckWizard;
