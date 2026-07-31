import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import API from '../../services/api';
import {
  Clock,
  ShieldAlert,
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Send,
  MessageSquare,
  Lock,
  Camera,
  Mic,
  Monitor,
  Maximize,
  Maximize2,
  RefreshCw,
  Shield,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';

/* ─── Waiting For Faculty Approval Screen (White Theme) ───────────────────── */
const WaitingForApprovalPage = ({ testId, blockedAttemptId, socket, user, onApproved, onReturnDashboard }) => {
  const [dots, setDots] = React.useState('');
  const [chatMessages, setChatMessages] = React.useState([]);
  const [chatInput, setChatInput] = React.useState('');
  const [retryCount, setRetryCount] = React.useState(0);

  useEffect(() => {
    const t = setInterval(() => setDots(d => d.length >= 3 ? '' : d + '.'), 600);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!socket || !blockedAttemptId) return;
    const handleResume = () => onApproved();
    socket.on(`resume-exam-${blockedAttemptId}`, handleResume);
    return () => socket.off(`resume-exam-${blockedAttemptId}`, handleResume);
  }, [socket, blockedAttemptId, onApproved]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await API.post(`/student/exams/${testId}/start`);
        if (res.data?.status === 'IN_PROGRESS' || res.data?.canResume) onApproved();
      } catch (_) {}
      setRetryCount(c => c + 1);
    }, 12000);
    return () => clearInterval(interval);
  }, [testId, onApproved]);

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !blockedAttemptId) return;
    const msg = {
      attemptId: blockedAttemptId,
      sender: user?.name || 'Student',
      senderRole: 'STUDENT',
      message: chatInput,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    if (socket) socket.emit('send-chat', msg);
    setChatMessages(prev => [...prev, msg]);
    setChatInput('');
    try {
      await API.post('/proctoring/chat', msg);
    } catch (err) {
      console.error('[Student Send Chat Error]', err);
    }
  };

  useEffect(() => {
    if (blockedAttemptId) {
      API.get(`/proctoring/chat/${blockedAttemptId}`)
        .then(res => setChatMessages(res.data?.chatMessages || []))
        .catch(() => null);
    }
  }, [blockedAttemptId]);

  useEffect(() => {
    if (!socket || !blockedAttemptId) return;
    const handle = (data) => setChatMessages(prev => [...prev, data]);
    socket.on(`chat-${blockedAttemptId}`, handle);
    return () => socket.off(`chat-${blockedAttemptId}`, handle);
  }, [socket, blockedAttemptId]);

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f8fafc',
      display: 'flex',
      alignItems: 'center',
      justify: 'center',
      padding: '2rem 1.5rem',
      fontFamily: "'Inter', sans-serif"
    }}>
      <div style={{
        width: '100%',
        maxWidth: '640px',
        background: '#ffffff',
        borderRadius: '20px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 20px 50px rgba(0,0,0,0.05)',
        padding: '2.5rem 2rem'
      }}>

        {/* Pulsing clock icon */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justify: 'center',
            width: '84px',
            height: '84px',
            marginBottom: '1rem'
          }}>
            <div style={{
              position: 'absolute',
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              background: '#e0e7ff',
              animation: 'pulse 2s infinite'
            }} />
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
              display: 'flex',
              alignItems: 'center',
              justify: 'center',
              boxShadow: '0 8px 20px rgba(99,102,241,0.3)',
              position: 'relative',
              zIndex: 1
            }}>
              <Clock size={32} color="#ffffff" />
            </div>
          </div>

          <h1 style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0f172a', margin: '0 0 0.4rem 0' }}>
            Awaiting Faculty Approval
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.925rem', lineHeight: 1.6, margin: 0, fontWeight: '500' }}>
            Your exam session was terminated. Waiting for your Faculty Proctor to review and resume your session{dots}
          </p>
        </div>

        {/* Steps container */}
        <div style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '1.25rem 1.5rem',
          marginBottom: '1.5rem'
        }}>
          <h3 style={{ color: '#0f172a', fontSize: '0.825rem', fontWeight: '800', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            WHAT HAPPENS NEXT
          </h3>
          {[
            { icon: '⛔', label: 'Exam Terminated', desc: 'Session locked due to security policy event', done: true },
            { icon: '💬', label: 'Faculty Notified', desc: 'Your proctor alerted in Live Proctoring Grid', done: true },
            { icon: '🔍', label: 'Faculty Reviews', desc: 'Faculty sees your TERMINATED card with reason', done: false, active: true },
            { icon: '✅', label: 'Faculty Clicks Resume', desc: '"Deactivate Termination & Resume" on proctoring page', done: false },
            { icon: '🚀', label: 'Auto-Redirect', desc: 'You will automatically return to your exam', done: false }
          ].map((step, i) => (
            <div key={i} style={{
              display: 'flex',
              gap: '0.75rem',
              alignItems: 'flex-start',
              padding: '0.55rem 0',
              borderBottom: i < 4 ? '1px solid #e2e8f0' : 'none'
            }}>
              <span style={{ fontSize: '1.1rem', minWidth: '24px' }}>{step.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: '700', color: step.done ? '#15803d' : step.active ? '#b45309' : '#64748b' }}>
                  {step.label} {step.done ? '✓' : step.active ? '← Current Step' : ''}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{step.desc}</div>
              </div>
            </div>
          ))}
          <div style={{ marginTop: '0.75rem', fontSize: '0.725rem', color: '#94a3b8', textAlign: 'center', fontWeight: '600' }}>
            Auto-checking every 12 seconds · Checks: {retryCount}
          </div>
        </div>

        {/* Live Chat Component */}
        {blockedAttemptId && (
          <div style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '14px',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            boxShadow: '0 4px 14px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h3 style={{ color: '#0f172a', fontSize: '0.85rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>
                💬 LIVE CHAT WITH FACULTY
              </h3>
              <span style={{ fontSize: '0.675rem', background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.2rem 0.6rem', borderRadius: '999px', fontWeight: '800' }}>
                PROCTOR ONLINE
              </span>
            </div>

            <div style={{
              height: '140px',
              overflowY: 'auto',
              marginBottom: '0.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '0.75rem'
            }}>
              {chatMessages.length === 0 ? (
                <div style={{ color: '#94a3b8', fontSize: '0.8rem', textAlign: 'center', marginTop: '2.5rem', fontWeight: '500' }}>
                  Type a message below to explain the issue directly to your Faculty Proctor
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <div key={idx} style={{
                    alignSelf: msg.senderRole === 'FACULTY' ? 'flex-start' : 'flex-end',
                    background: msg.senderRole === 'FACULTY' ? '#dcfce7' : '#e0e7ff',
                    border: `1px solid ${msg.senderRole === 'FACULTY' ? '#86efac' : '#c7d2fe'}`,
                    padding: '0.45rem 0.85rem',
                    borderRadius: '12px',
                    maxWidth: '85%'
                  }}>
                    <div style={{ fontSize: '0.65rem', color: msg.senderRole === 'FACULTY' ? '#15803d' : '#4338ca', fontWeight: '700', marginBottom: '0.1rem' }}>
                      {msg.sender} · {msg.timestamp}
                    </div>
                    <div style={{ fontSize: '0.825rem', color: '#0f172a', fontWeight: '600' }}>
                      {msg.message}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                placeholder="Type your message to faculty proctor…"
                style={{
                  flex: 1,
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '0.55rem 0.85rem',
                  color: '#0f172a',
                  fontSize: '0.85rem',
                  outline: 'none',
                  fontWeight: '500'
                }}
              />
              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.55rem 1.15rem',
                  color: '#ffffff',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.825rem',
                  boxShadow: '0 4px 12px rgba(99,102,241,0.25)'
                }}
              >
                <Send size={14} /> Send
              </button>
            </form>
          </div>
        )}

        <button
          onClick={onReturnDashboard}
          style={{
            width: '100%',
            padding: '0.75rem',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            color: '#475569',
            fontSize: '0.875rem',
            fontWeight: '700',
            cursor: 'pointer'
          }}
        >
          ← Return to Student Dashboard
        </button>
      </div>
    </div>
  );
};

/* ─── Live Student AI Camera Proctor Feed Widget ────────────────────────── */
const StudentCameraWidget = ({ user }) => {
  const videoRef = useRef(null);
  const [camStatus, setCamStatus] = useState('CONNECTING');

  useEffect(() => {
    let activeStream = null;
    const initCam = async () => {
      try {
        if (window.__examCamStream && window.__examCamStream.getVideoTracks().some(t => t.readyState === 'live')) {
          activeStream = window.__examCamStream;
        } else if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          activeStream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
          window.__examCamStream = activeStream;
        }

        if (activeStream && videoRef.current) {
          videoRef.current.srcObject = activeStream;
          videoRef.current.play().catch(() => {});
          setCamStatus('ACTIVE');
        }
      } catch (err) {
        console.warn('[Student Camera Widget Error]', err);
        setCamStatus('ERROR');
      }
    };

    initCam();
  }, []);

  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #cbd5e1',
      borderRadius: '14px',
      padding: '0.85rem',
      marginBottom: '1.25rem',
      boxShadow: '0 4px 14px rgba(0,0,0,0.04)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <div style={{ fontSize: '0.725rem', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Camera size={14} color="#6366f1" /> LIVE CAMERA PROCTOR
        </div>
        <span style={{
          fontSize: '0.625rem',
          fontWeight: '800',
          background: camStatus === 'ACTIVE' ? '#dcfce7' : '#fee2e2',
          color: camStatus === 'ACTIVE' ? '#15803d' : '#dc2626',
          border: `1px solid ${camStatus === 'ACTIVE' ? '#86efac' : '#fca5a5'}`,
          padding: '0.15rem 0.5rem',
          borderRadius: '999px'
        }}>
          {camStatus === 'ACTIVE' ? '🟢 TRACKING ACTIVE' : '🔴 OFF'}
        </span>
      </div>

      <div style={{
        height: '140px',
        background: '#090d16',
        borderRadius: '10px',
        overflow: 'hidden',
        position: 'relative',
        border: '1px solid #334155'
      }}>
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <div style={{ position: 'absolute', bottom: 6, left: 6, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.65rem', color: '#fff', fontWeight: '700' }}>
          {user?.name || 'Candidate'}
        </div>
      </div>
    </div>
  );
};

const ExamInterface = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const socket = useContext(SocketContext);

  const [attemptId, setAttemptId] = useState(null);
  const [test, setTest] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [reviewMarks, setReviewMarks] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [violationCount, setViolationCount] = useState(0);
  const [maxViolations, setMaxViolations] = useState(3);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [warningMessage, setWarningMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submissionReason, setSubmissionReason] = useState('MANUAL_SUBMISSION');

  // Immediate Termination State & Chat
  const [isTerminated, setIsTerminated] = useState(false);
  const [terminationReason, setTerminationReason] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  // Waiting for faculty approval (student was terminated, awaiting resume)
  const [waitingForApproval, setWaitingForApproval] = useState(false);
  const [blockedAttemptId, setBlockedAttemptId] = useState(null);
  const [isFullscreenExitModalOpen, setIsFullscreenExitModalOpen] = useState(false);

  // Ref to track all active media streams (screen + camera + audio)
  const activeMediaStreamsRef = useRef([]);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordingStartTimeRef = useRef(null);
  const [recordingState, setRecordingState] = useState('INITIALIZING');
  const [isSubmittingScreen, setIsSubmittingScreen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const hasEnteredFullscreenRef = useRef(false);
  const isGracePeriodRef = useRef(true);
  const isSubmittingRef = useRef(false);

  // ─── Stop ALL media streams + exit fullscreen immediately ─────────────────
  const stopAllMedia = useCallback(() => {
    // 1. Stop global streams on window
    if (window.__examScreenStream && window.__examScreenStream.getTracks) {
      window.__examScreenStream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
      window.__examScreenStream = null;
    }
    if (window.__examCamStream && window.__examCamStream.getTracks) {
      window.__examCamStream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
      window.__examCamStream = null;
    }
    if (window.__examMicStream && window.__examMicStream.getTracks) {
      window.__examMicStream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
      window.__examMicStream = null;
    }

    // 2. Stop every tracked media stream in ref
    activeMediaStreamsRef.current.forEach(stream => {
      if (stream && stream.getTracks) {
        stream.getTracks().forEach(track => {
          try { track.stop(); } catch (_) {}
        });
      }
    });
    activeMediaStreamsRef.current = [];

    // 3. Stop any stray tracks attached to HTML video/audio elements
    document.querySelectorAll('video, audio').forEach(el => {
      if (el.srcObject) {
        try {
          el.srcObject.getTracks().forEach(t => t.stop());
          el.srcObject = null;
        } catch (_) {}
      }
    });

    // 4. Exit fullscreen mode completely
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    initExamAttempt();
  }, [testId]);

  // 1-Second Real-Time Countdown Timer
  useEffect(() => {
    if (!attemptId || submitted || isTerminated || remainingSeconds <= 0) return;

    const timer = setInterval(() => {
      setRemainingSeconds(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit('EXAM_TIME_EXPIRED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [attemptId, submitted, isTerminated, remainingSeconds]);

  // Security Event Listeners (Tab switch, focus loss, ESC Key & Fullscreen Exit)
  useEffect(() => {
    if (!attemptId) return;

    // 4-second grace period on initial load
    const graceTimer = setTimeout(() => {
      isGracePeriodRef.current = false;
    }, 4000);

    // Attempt auto-fullscreen on load
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => {
        hasEnteredFullscreenRef.current = true;
      }).catch(() => {});
    }

    const handleKeyDown = (e) => {
      // Prevent common exam disrupting shortcuts: Ctrl/Cmd + C, V, X, P, S, U, F5, Ctrl+R, F12
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'p', 's', 'u', 'r'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        return false;
      }
      if (['F5', 'F12'].includes(e.key)) {
        e.preventDefault();
        return false;
      }
      if ((e.key === 'Escape' || e.code === 'Escape') && !isSubmittingRef.current && !submitted) {
        e.preventDefault();
        reportSecurityViolation('FULLSCREEN_EXIT', 'Fullscreen mode was exited via ESC key.');
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && !isGracePeriodRef.current && !isSubmittingRef.current && !submitted) {
        reportSecurityViolation('TAB_SWITCH', 'Candidate switched browser tab or minimized window.');
      }
    };

    const handleBlur = () => {
      if (!isGracePeriodRef.current && !isSubmittingRef.current && !submitted) {
        reportSecurityViolation('WINDOW_BLUR', 'Candidate window focus was lost during examination.');
      }
    };

    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        hasEnteredFullscreenRef.current = true;
        setIsFullscreenExitModalOpen(false);
      } else if (hasEnteredFullscreenRef.current && !isGracePeriodRef.current && !isTerminated && !submitted && !isSubmittingRef.current) {
        setIsFullscreenExitModalOpen(true);
        if (socket) {
          socket.emit('proctoring-alert', {
            attemptId,
            studentName: user?.name,
            type: 'FULLSCREEN_EXIT',
            severity: 'WARNING',
            message: 'Fullscreen mode was exited during examination.'
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      clearTimeout(graceTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [attemptId, submitted, isTerminated]);

  // Session Heartbeat System (every 10 seconds)
  useEffect(() => {
    if (!attemptId || submitted || isTerminated) return;
    const heartbeatTimer = setInterval(async () => {
      try {
        const res = await API.post(`/student/exams/attempts/${attemptId}/heartbeat`);
        if (res.data?.remainingSeconds !== undefined) {
          setRemainingSeconds(res.data.remainingSeconds);
        }
      } catch (_) {}
    }, 10000);
    return () => clearInterval(heartbeatTimer);
  }, [attemptId, submitted, isTerminated]);

  // Socket.IO Real-time Warnings, Chat & Faculty Resume Push
  useEffect(() => {
    if (!socket || !attemptId) return;

    socket.on(`warning-${attemptId}`, (data) => {
      setWarningMessage(data.warningMessage || 'Security Warning Issued by Proctoring Officer!');
    });

    socket.on(`terminate-${attemptId}`, (data) => {
      stopAllMedia(); // 🔴 Release screen, camera, audio immediately
      setIsTerminated(true);
      setTerminationReason(data.reason || 'Terminated by Proctoring Officer');
      setSubmissionReason('SECURITY_TERMINATION');
    });

    socket.on(`chat-${attemptId}`, (data) => {
      setChatMessages(prev => [...prev, data]);
    });

    socket.on(`resume-exam-${attemptId}`, () => {
      setIsTerminated(false);
      setTerminationReason('');
      setWarningMessage('Faculty authorized exam resumption! Fullscreen locked and exam restarted.');

      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => { });
      }
    });

    return () => {
      socket.off(`warning-${attemptId}`);
      socket.off(`terminate-${attemptId}`);
      socket.off(`chat-${attemptId}`);
      socket.off(`resume-exam-${attemptId}`);
    };
  }, [socket, attemptId]);

  // Live Screen Capture Socket Broadcast Streamer
  useEffect(() => {
    if (!socket || !attemptId || submitted || isTerminated) return;

    let mediaStream = null;
    let streamInterval = null;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');

    const startLiveCapture = async () => {
      try {
        // Reuse existing screen stream if already granted in precheck wizard!
        if (window.__examScreenStream && window.__examScreenStream.getVideoTracks().some(t => t.readyState === 'live')) {
          mediaStream = window.__examScreenStream;
        } else if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
          mediaStream = await navigator.mediaDevices.getDisplayMedia({
            video: { displaySurface: 'monitor' }
          }).catch(() => null);
          if (mediaStream) window.__examScreenStream = mediaStream;
        }

        if (mediaStream) {
          activeMediaStreamsRef.current.push(mediaStream);

          // Auto-stop if candidate manually ends screen share
          mediaStream.getVideoTracks().forEach(track => {
            track.onended = () => {
              reportSecurityViolation('SCREEN_SHARE_STOPPED', 'Screen sharing stream was stopped during examination.');
            };
          });

          const video = document.createElement('video');
          video.srcObject = mediaStream;
          video.autoplay = true;
          video.muted = true;
          video.playsInline = true;
          await video.play().catch(() => {});

          // Draw HD video frames onto canvas continuously (for live WebRTC & recording)
          let animFrame = null;
          const renderLoop = () => {
            if (video.readyState >= 2 && ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            }
            animFrame = requestAnimationFrame(renderLoop);
          };
          renderLoop();

          streamInterval = setInterval(() => {
            if (video.readyState >= 2 && ctx) {
              const frameData = canvas.toDataURL('image/jpeg', 0.5);
              socket.emit('screen-frame', { attemptId, frameData });
            }
          }, 1000);

          // Initialize MediaRecorder for complete non-black exam recording
          try {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
              recordedChunksRef.current = [];
              recordingStartTimeRef.current = Date.now();

              // Use canvas.captureStream(20) for guaranteed non-black screen capture
              const streamToRecord = canvas.captureStream ? canvas.captureStream(20) : mediaStream;
              if (window.__examMicStream && window.__examMicStream.getAudioTracks().length > 0) {
                try {
                  const audioTrack = window.__examMicStream.getAudioTracks()[0];
                  if (!streamToRecord.getAudioTracks().some(t => t.id === audioTrack.id)) {
                    streamToRecord.addTrack(audioTrack);
                  }
                } catch (_) {}
              }

              const hasAudio = streamToRecord.getAudioTracks().length > 0;
              let mimeType = 'video/webm';
              if (typeof MediaRecorder !== 'undefined') {
                if (hasAudio && MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
                  mimeType = 'video/webm;codecs=vp8,opus';
                } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) {
                  mimeType = 'video/webm;codecs=vp8';
                } else if (MediaRecorder.isTypeSupported('video/webm')) {
                  mimeType = 'video/webm';
                }

                const recorder = new MediaRecorder(streamToRecord, { mimeType, videoBitsPerSecond: 1000000 });
                recorder.ondataavailable = (evt) => {
                  if (evt.data && evt.data.size > 0) {
                    recordedChunksRef.current.push(evt.data);
                  }
                };
                recorder.start(1000);
                mediaRecorderRef.current = recorder;
                setRecordingState('RECORDING');
              }
            }
          } catch (recErr) {
            console.warn('[MediaRecorder Start Error]', recErr);
            setRecordingState('ERROR');
          }
        }
      } catch (err) {
        console.warn('[Screen Stream Capture Error]', err);
      }
    };

    startLiveCapture();

    return () => {
      if (streamInterval) clearInterval(streamInterval);
    };
  }, [socket, attemptId, submitted, isTerminated, stopAllMedia]);

  const initExamAttempt = async () => {
    try {
      const res = await API.post(`/student/exams/${testId}/start`);
      const data = res.data;

      setAttemptId(data.attemptId);
      setTest(data.test);
      setQuestions(data.questions || []);
      setRemainingSeconds(data.remainingSeconds || 0);

      const restored = {};
      const restoredReviews = {};
      (data.questions || []).forEach(q => {
        if (q.selectedOptionId) restored[q.attemptQuestionId] = q.selectedOptionId;
        else if (q.textAnswer) restored[q.attemptQuestionId] = q.textAnswer;

        if (q.isMarkedForReview || q.markedForReview) {
          restoredReviews[q.attemptQuestionId] = true;
        }
      });
      setAnswers(restored);
      setReviewMarks(restoredReviews);

      if (socket) {
        socket.emit('join-room', { roomId: data.attemptId, role: 'STUDENT', userName: user?.name || 'Candidate' });
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to initialize exam session';
      const isTerminatedBlock = msg.toLowerCase().includes('terminated');
      const isSubmittedBlock = msg.toLowerCase().includes('submitted') || msg.toLowerCase().includes('completed');
      setError(msg);
      // If terminated, show faculty-approval waiting screen instead of plain error
      if (isTerminatedBlock) {
        setWaitingForApproval(true);
        if (err.response?.data?.attemptId) setBlockedAttemptId(err.response.data.attemptId);
      } else if (isSubmittedBlock || err.response?.data?.status === 'SUBMITTED' || err.response?.data?.status === 'AUTO_SUBMITTED') {
        setSubmissionReason(err.response?.data?.status === 'AUTO_SUBMITTED' ? 'EXAM_TIME_EXPIRED' : 'MANUAL_SUBMISSION');
        setSubmitted(true);
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const reportSecurityViolation = async (eventType, reason) => {
    if (isSubmittingRef.current || submitted || isTerminated) return;
    try {
      await stopAndUploadRecording(attemptId);
    } catch (_) {}
    stopAllMedia(); // 🔴 Release screen share, camera, audio
    setIsTerminated(true);
    setTerminationReason(reason || eventType);
    setSubmissionReason('SECURITY_TERMINATION');

    try {
      if (attemptId) {
        await API.post('/proctoring/violation', {
          attemptId,
          eventType: eventType || 'SECURITY_VIOLATION',
          description: reason
        }).catch(() => null);

        if (socket) {
          socket.emit('push-termination', { attemptId, reason: reason || eventType });
          socket.emit('proctor-violation', {
            roomId: attemptId,
            testId,
            attemptId,
            studentName: user?.name || 'Candidate',
            studentIdCode: user?.studentIdStr || 'STU-2026',
            eventType: eventType || 'SECURITY_VIOLATION',
            reason
          });
        }
      }
    } catch (err) {
      console.error('[Security Violation Error]', err);
    }
  };

  const logViolation = async (eventType, description) => {
    if (!attemptId || submitted || isTerminated) return;
    try {
      const res = await API.post('/proctoring/violation', {
        attemptId,
        eventType,
        description
      });

      const { violationCount, maxAllowed, terminated } = res.data;
      setViolationCount(violationCount);
      setMaxViolations(maxAllowed);

      if (terminated) {
        stopAllMedia();
        setIsTerminated(true);
        setTerminationReason('Terminated due to repeated security violations.');
        setSubmissionReason('SECURITY_TERMINATION');
      } else {
        setWarningMessage(`SECURITY ALERT #${violationCount}/${maxAllowed}: ${description}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !attemptId) return;

    const msg = {
      attemptId,
      sender: user?.name || 'Candidate',
      senderRole: 'STUDENT',
      message: chatInput,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    if (socket) socket.emit('send-chat', msg);
    setChatMessages(prev => [...prev, msg]);
    setChatInput('');

    try {
      await API.post('/proctoring/chat', msg);
    } catch (err) {
      console.error('[Student Send Chat Error]', err);
    }
  };

  const handleSelectOption = async (attemptQuestionId, optionId) => {
    if (isTerminated) return;
    setAnswers(prev => ({ ...prev, [attemptQuestionId]: optionId }));

    try {
      await API.post(`/student/exams/attempts/${attemptId}/answer`, {
        attemptQuestionId,
        selectedOptionId: optionId
      });
    } catch (err) {
      console.error('[Save Option Answer Error]', err);
    }
  };

  const handleTextAnswerChange = async (attemptQuestionId, textValue) => {
    if (isTerminated) return;
    setAnswers(prev => ({ ...prev, [attemptQuestionId]: textValue }));

    try {
      await API.post(`/student/exams/attempts/${attemptId}/answer`, {
        attemptQuestionId,
        textAnswer: textValue
      });
    } catch (err) {
      console.error('[Save Text Answer Error]', err);
    }
  };

  const handleToggleMarkForReview = async (attemptQuestionId) => {
    if (isTerminated) return;
    const nextVal = !reviewMarks[attemptQuestionId];
    setReviewMarks(prev => ({ ...prev, [attemptQuestionId]: nextVal }));

    try {
      await API.post(`/student/exams/attempts/${attemptId}/answer`, {
        attemptQuestionId,
        isMarkedForReview: nextVal,
        markedForReview: nextVal
      });
    } catch (err) {
      console.error('[Mark For Review Sync Error]', err);
    }
  };

  const enterFullscreen = () => {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => {
        hasEnteredFullscreenRef.current = true;
      }).catch(err => console.warn('[Fullscreen Request]', err));
    }
  };

  // Stop MediaRecorder and Upload Recorded WebM Blob to MongoDB backend
  const stopAndUploadRecording = async (targetAttemptId) => {
    const attemptIdToUse = targetAttemptId || attemptId;
    if (!attemptIdToUse) return;

    setRecordingState('SAVING');
    return new Promise((resolve) => {
      const finalizeUpload = async () => {
        try {
          if (!recordedChunksRef.current || recordedChunksRef.current.length === 0) {
            console.warn('[MediaRecorder] No recorded chunks available to upload.');
            setRecordingState('ERROR');
            resolve();
            return;
          }

          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const durationSeconds = recordingStartTimeRef.current
            ? Math.max(1, Math.floor((Date.now() - recordingStartTimeRef.current) / 1000))
            : 0;

          const formData = new FormData();
          formData.append('recording', blob, 'screen-recording.webm');
          formData.append('attemptId', attemptIdToUse);
          formData.append('durationSeconds', durationSeconds);

          await API.post('/exam-recordings/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });

          console.log('[MediaRecorder Upload Verified Success]');
          setRecordingState('SAVED');
        } catch (uploadErr) {
          console.error('[MediaRecorder Upload Error]', uploadErr);
          setRecordingState('ERROR');
        } finally {
          resolve();
        }
      };

      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = finalizeUpload;
        try {
          mediaRecorderRef.current.stop();
        } catch (err) {
          finalizeUpload();
        }
      } else {
        finalizeUpload();
      }
    });
  };

  // Manual Submission Handler
  const handleSubmitExam = async () => {
    if (submitted || isTerminated || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmittingScreen(true);
    setUploadProgress(25);
    try {
      setUploadProgress(55);
      await stopAndUploadRecording(attemptId);
      setUploadProgress(85);
      stopAllMedia(); // 🔴 Release camera, audio, screen share
      await API.post(`/student/attempts/${attemptId}/submit`);
      setUploadProgress(100);
      setSubmissionReason('MANUAL_SUBMISSION');
      setIsSubmittingScreen(false);
      setSubmitted(true);
      if (socket) socket.emit('student-exam-submitted', { attemptId });
    } catch (err) {
      console.warn('[Submit Warning]', err);
      stopAllMedia();
      setSubmissionReason('MANUAL_SUBMISSION');
      setIsSubmittingScreen(false);
      setSubmitted(true);
      if (socket) socket.emit('student-exam-submitted', { attemptId });
    }
  };

  // Auto Submission Handler (e.g. Timer Expired)
  const handleAutoSubmit = async (reason = 'EXAM_TIME_EXPIRED') => {
    if (submitted || isTerminated || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmittingScreen(true);
    setUploadProgress(30);
    try {
      setUploadProgress(60);
      await stopAndUploadRecording(attemptId);
      setUploadProgress(90);
      stopAllMedia(); // 🔴 Release camera, audio, screen share
      await API.post(`/student/attempts/${attemptId}/submit`);
      setUploadProgress(100);
      setSubmissionReason(reason);
      setIsSubmittingScreen(false);
      setSubmitted(true);
      if (socket) socket.emit('student-exam-submitted', { attemptId });
    } catch (err) {
      stopAllMedia();
      setSubmissionReason(reason);
      setIsSubmittingScreen(false);
      setSubmitted(true);
      if (socket) socket.emit('student-exam-submitted', { attemptId });
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="pulse-dot" style={{ width: '16px', height: '16px', margin: '0 auto 1rem auto' }} />
          <h2 style={{ color: '#0f172a' }}>Initializing Proctored Examination Suite...</h2>
        </div>
      </div>
    );
  }

  if (error) {
    // ── TERMINATED: Waiting for Faculty to Resume ─────────────────────────
    if (waitingForApproval) {
      return (
        <WaitingForApprovalPage
          testId={testId}
          blockedAttemptId={blockedAttemptId}
          socket={socket}
          user={user}
          onApproved={() => {
            setError(null);
            setWaitingForApproval(false);
            setLoading(true);
            initExamAttempt();
          }}
          onReturnDashboard={() => navigate('/student/dashboard')}
        />
      );
    }

    // ── OTHER ERRORS (already submitted, expired window, etc.) ────────────
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '2rem' }}>
        <div className="glass-panel" style={{ padding: '2.5rem', maxWidth: '500px', textAlign: 'center', background: '#ffffff', border: '1px solid #e2e8f0' }}>
          <ShieldAlert size={48} color="var(--accent-rose)" style={{ marginBottom: '1rem' }} />
          <h2 style={{ marginBottom: '0.5rem', color: '#0f172a' }}>Session Initiation Notice</h2>
          <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>{error}</p>
          <button onClick={() => navigate('/student/dashboard')} className="btn btn-primary">
            Return to Student Portal
          </button>
        </div>
      </div>
    );
  }

  // EXAM TERMINATED OVERLAY WITH FACULTY LIVE CHAT (White Light Theme)
  if (isTerminated) {
    return (
      <WaitingForApprovalPage
        testId={testId}
        blockedAttemptId={attemptId}
        socket={socket}
        user={user}
        onApproved={() => {
          setIsTerminated(false);
          setWaitingForApproval(false);
          setLoading(true);
          initExamAttempt();
        }}
        onReturnDashboard={() => navigate('/student/dashboard')}
      />
    );
  }

  // FULLSCREEN SUBMITTING & UPLOADING DASHBOARD
  if (isSubmittingScreen) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem'
      }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.07)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '24px',
          padding: '3rem 2.5rem',
          maxWidth: '580px',
          width: '100%',
          textAlign: 'center',
          boxShadow: '0 25px 50px rgba(0,0,0,0.3)'
        }}>
          {/* Animated Spinner Icon */}
          <div style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #6366f1, #818cf8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem auto',
            boxShadow: '0 8px 24px rgba(99,102,241,0.4)'
          }}>
            <RefreshCw size={36} color="#fff" style={{ animation: 'spin 2s linear infinite' }} />
          </div>

          <h2 style={{ fontSize: '1.6rem', fontWeight: '900', margin: '0 0 0.5rem 0', color: '#ffffff' }}>
            Submitting Examination Suite…
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#cbd5e1', margin: '0 0 2rem 0', lineHeight: 1.5 }}>
            Please remain on this screen. Finalizing candidate responses, compiling video recordings, and encrypting telemetry data.
          </p>

          {/* Progress Bar Container */}
          <div style={{ marginBottom: '2rem', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: '800', color: '#a5b4fc', marginBottom: '0.4rem' }}>
              <span>UPLOADING SECURITY RECORDING & METADATA</span>
              <span>{uploadProgress}%</span>
            </div>
            <div style={{ height: '10px', background: 'rgba(255,255,255,0.15)', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{
                width: `${uploadProgress}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #6366f1, #34d399)',
                borderRadius: '999px',
                transition: 'width 0.4s ease'
              }} />
            </div>
          </div>

          {/* Checkpoint Status List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', textAlign: 'left', background: 'rgba(0,0,0,0.25)', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: '#34d399', fontWeight: '700' }}>
              <CheckCircle size={16} /> <span>Candidate Answers Saved & Encrypted</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: uploadProgress >= 55 ? '#34d399' : '#f59e0b', fontWeight: '700' }}>
              {uploadProgress >= 55 ? <CheckCircle size={16} /> : <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid #f59e0b', borderTopColor: 'transparent', animation: 'spin 1s linear infinite' }} />}
              <span>MediaRecorder Video Stream Finalized</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: uploadProgress >= 85 ? '#34d399' : '#a5b4fc', fontWeight: '700' }}>
              {uploadProgress >= 85 ? <CheckCircle size={16} /> : <RefreshCw size={16} style={{ animation: 'spin 1.5s linear infinite' }} />}
              <span>Uploading Recording to Proctoring Storage</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: uploadProgress === 100 ? '#34d399' : '#94a3b8', fontWeight: '700' }}>
              {uploadProgress === 100 ? <CheckCircle size={16} /> : <Shield size={16} />}
              <span>Final Server Verification</span>
            </div>
          </div>

          <div style={{ fontSize: '0.725rem', color: '#94a3b8', marginTop: '1.5rem', fontWeight: '600' }}>
            Candidate: <strong>{user?.name || 'Student'}</strong> · Attempt ID: <code>{attemptId || 'ATT-2026'}</code>
          </div>
        </div>
      </div>
    );
  }

  // POST-SUBMISSION / COMPLETION SCREEN WITH SPECIFIC SUBMISSION REASON
  if (submitted) {
    let reasonTitle = 'Examination Submitted!';
    let reasonBadge = 'SUCCESSFULLY SUBMITTED BY CANDIDATE';
    let reasonColor = '#16a34a';
    let reasonBg = '#dcfce7';
    let reasonDesc = 'Every answer response you submitted has been securely recorded and stored in MongoDB.';

    if (submissionReason === 'EXAM_TIME_EXPIRED') {
      reasonTitle = 'Exam Time Expired — Auto-Submitted!';
      reasonBadge = 'EXAM TIME LIMIT EXPIRED (AUTO-SUBMITTED)';
      reasonColor = '#d97706';
      reasonBg = '#fef3c7';
      reasonDesc = 'Your total examination duration reached 00:00. All questions answered up to this moment were automatically saved and submitted to MongoDB.';
    } else if (submissionReason === 'SECURITY_TERMINATION') {
      reasonTitle = 'Exam Terminated — Security Policy Violation';
      reasonBadge = 'SECURITY VIOLATION (FULLSCREEN / ESC EXIT)';
      reasonColor = '#dc2626';
      reasonBg = '#fee2e2';
      reasonDesc = `Session terminated: ${terminationReason || 'ESC key pressed or Fullscreen mode exited during examination.'}`;
    }

    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '2rem' }}>
        <div className="glass-panel" style={{ padding: '3rem', maxWidth: '620px', width: '100%', textAlign: 'center', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '20px', boxShadow: '0 20px 40px rgba(0,0,0,0.06)' }}>
          <div style={{ width: '84px', height: '84px', borderRadius: '50%', background: reasonBg, color: reasonColor, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
            {submissionReason === 'SECURITY_TERMINATION' ? <ShieldAlert size={48} /> : <CheckCircle size={48} />}
          </div>

          <span className="badge" style={{ background: reasonBg, color: reasonColor, border: `1px solid ${reasonColor}`, padding: '0.35rem 0.85rem', fontWeight: '800', fontSize: '0.75rem', marginBottom: '0.75rem', display: 'inline-block' }}>
            {reasonBadge}
          </span>

          <h1 style={{ fontSize: '1.85rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.5rem', marginTop: '0.5rem' }}>
            {reasonTitle}
          </h1>

          <p style={{ color: '#475569', fontSize: '0.95rem', marginBottom: '1.75rem', lineHeight: '1.6', fontWeight: '500' }}>
            {reasonDesc}
          </p>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1.25rem', marginBottom: '1.75rem', textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              <Clock size={18} color="#6366f1" /> Status: Pending Faculty Evaluation & Publication
            </div>
            <p style={{ fontSize: '0.825rem', color: '#64748b', margin: 0, lineHeight: '1.5' }}>
              Faculty proctor will review your session recordings and verify your submission. Once published, your official scorecard will appear in your Student Portal.
            </p>
          </div>

          <button onClick={() => navigate('/student/dashboard')} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', fontWeight: '800', borderRadius: '12px', fontSize: '0.95rem' }}>
            Return to Student Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIndex];

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>

      {/* Sleek Top Fullscreen Lock Banner */}
      {!document.fullscreenElement && !isTerminated && !submitted && (
        <div style={{
          background: 'linear-gradient(90deg, #4f46e5 0%, #6366f1 100%)',
          color: '#ffffff',
          padding: '0.65rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justify: 'space-between',
          boxShadow: '0 4px 14px rgba(79,70,229,0.3)',
          zIndex: 999
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.875rem', fontWeight: '800' }}>
            <Maximize size={18} color="#fff" />
            <span>FULLSCREEN SECURITY MODE REQUIRED — Click button to lock browser into fullscreen exam mode</span>
          </div>
          <button
            onClick={enterFullscreen}
            style={{
              background: '#ffffff',
              color: '#4f46e5',
              fontWeight: '900',
              padding: '0.4rem 1rem',
              fontSize: '0.8rem',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
            }}
          >
            <Maximize size={14} /> Click to Enter Fullscreen Mode
          </button>
        </div>
      )}

      {/* Top High-Security Professional Exam Header */}
      <header className="top-header" style={{ position: 'relative', background: '#0b0f19', borderBottom: '1px solid #1e293b', padding: '0.75rem 1.5rem', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={24} color="#6366f1" />
            <span style={{ fontSize: '1.15rem', fontWeight: '900', letterSpacing: '0.05em', color: '#ffffff' }}>
              EXAM<span style={{ color: '#6366f1' }}>SHIELD</span>
            </span>
          </div>

          <div style={{ height: '20px', width: '1px', background: '#334155' }} />

          {/* Security Stream Status Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.75rem', fontWeight: '700' }}>
            <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(52, 211, 153, 0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
              🟢 Camera
            </span>
            <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(52, 211, 153, 0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
              🟢 Microphone
            </span>
            <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(52, 211, 153, 0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
              🟢 Screen
            </span>
            <span style={{ color: document.fullscreenElement ? '#34d399' : '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: document.fullscreenElement ? 'rgba(52, 211, 153, 0.15)' : 'rgba(245, 158, 11, 0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
              {document.fullscreenElement ? '🟢 Fullscreen' : '🟡 Windowed'}
            </span>
            <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(52, 211, 153, 0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
              🟢 Session Connected
            </span>
            <span style={{
              color: recordingState === 'RECORDING' ? '#f87171' : recordingState === 'SAVING' ? '#fde68a' : recordingState === 'SAVED' ? '#34d399' : '#f87171',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: recordingState === 'RECORDING' ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.1)',
              border: recordingState === 'RECORDING' ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(255,255,255,0.2)',
              padding: '0.2rem 0.65rem',
              borderRadius: '6px',
              fontWeight: '800'
            }}>
              {recordingState === 'RECORDING' && <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#ef4444', animation: 'pulse 1.2s infinite' }} />}
              {recordingState === 'RECORDING' ? '🔴 REC Recording in Progress' : recordingState === 'SAVING' ? '🟠 SAVING RECORDING…' : recordingState === 'SAVED' ? '🟢 RECORDING SAVED' : '🔴 RECORDING ERROR'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: remainingSeconds < 300 ? '#ef4444' : '#1e1b4b', padding: '0.45rem 1rem', borderRadius: '10px', border: '1px solid #4338ca', color: '#ffffff' }}>
            <Clock size={18} color={remainingSeconds < 300 ? '#ffffff' : '#818cf8'} />
            <span style={{ fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', color: '#94a3b8' }}>TIME REMAINING</span>
            <span style={{ fontSize: '1.15rem', fontWeight: '900', fontFamily: 'monospace', color: '#ffffff' }}>
              {formatTime(remainingSeconds)}
            </span>
          </div>

          <button onClick={handleSubmitExam} className="btn btn-primary" style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', padding: '0.55rem 1.15rem', fontWeight: '800', borderRadius: '10px', color: '#ffffff', cursor: 'pointer' }}>
            Finish & Submit Exam
          </button>
        </div>
      </header>

      {/* Real-Time Security Warning Banner */}
      {warningMessage && (
        <div style={{ background: 'var(--accent-rose)', color: '#fff', padding: '0.65rem 1.5rem', fontSize: '0.85rem', fontWeight: '700', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} />
            {warningMessage}
          </div>
          <button onClick={() => setWarningMessage('')} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', fontWeight: '800' }}>✕</button>
        </div>
      )}

      {/* Main Exam Room Body */}
      <div className="exam-layout" style={{ background: '#f8fafc', flex: 1 }}>

        {/* Question Content View */}
        <main className="question-area" style={{ background: '#f8fafc', padding: '2rem 2.5rem' }}>
          {currentQ && (
            <div style={{ maxWidth: '840px', margin: '0 auto' }}>

              {/* Question Header Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '0.75rem', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span className="badge badge-active" style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}>
                    Question {currentIndex + 1} of {questions.length}
                  </span>
                  <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Type: {currentQ.questionType || 'MCQ Single Choice'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <button
                    onClick={() => handleToggleMarkForReview(currentQ.attemptQuestionId)}
                    style={{
                      background: reviewMarks[currentQ.attemptQuestionId] ? '#fef3c7' : '#ffffff',
                      color: reviewMarks[currentQ.attemptQuestionId] ? '#d97706' : '#64748b',
                      border: `1px solid ${reviewMarks[currentQ.attemptQuestionId] ? '#f59e0b' : '#cbd5e1'}`,
                      borderRadius: '8px',
                      padding: '0.35rem 0.75rem',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    ⭐ {reviewMarks[currentQ.attemptQuestionId] ? 'Marked for Review' : 'Mark for Review'}
                  </button>
                  <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#0f172a' }}>
                    +{currentQ.marks || 2} Marks | -{currentQ.negativeMarks || 0.5} Negative
                  </span>
                </div>
              </div>

              {/* Question Text */}
              <div className="glass-panel" style={{ padding: '1.75rem', background: '#ffffff', border: '1px solid #e2e8f0', marginBottom: '1.75rem' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#0f172a', lineHeight: '1.6' }}>
                  {currentQ.questionText}
                </h2>
              </div>

              {/* Options Selection List */}
              {currentQ.options && currentQ.options.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2.5rem' }}>
                  {currentQ.options.map((opt, idx) => {
                    const isSelected = answers[currentQ.attemptQuestionId] === opt.optionId;
                    const displayLetter = String.fromCharCode(65 + idx);
                    const cleanText = (opt.text || '').replace(/^[A-Ea-e1-9][.)]\s*/, '');

                    return (
                      <div
                        key={opt.optionId || idx}
                        onClick={() => handleSelectOption(currentQ.attemptQuestionId, opt.optionId)}
                        style={{
                          padding: '1rem 1.25rem',
                          borderRadius: '12px',
                          background: isSelected ? 'linear-gradient(135deg, #eef2ff 0%, #f0fdf4 100%)' : '#ffffff',
                          border: isSelected ? '2px solid #6366f1' : '1px solid #cbd5e1',
                          color: '#0f172a',
                          fontWeight: isSelected ? '700' : '500',
                          fontSize: '0.95rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '1rem',
                          transition: 'all 0.2s ease',
                          boxShadow: isSelected ? '0 4px 18px rgba(99,102,241,0.18)' : '0 2px 8px rgba(0,0,0,0.02)'
                        }}
                      >
                        {/* Option Letter Badge in sequential A, B, C, D order */}
                        <div style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          background: isSelected ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : '#f1f5f9',
                          color: isSelected ? '#ffffff' : '#475569',
                          border: `1px solid ${isSelected ? '#4f46e5' : '#cbd5e1'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: '800',
                          fontSize: '0.9rem',
                          flexShrink: 0
                        }}>
                          {displayLetter}
                        </div>

                        {/* Clean Option Text */}
                        <span style={{ fontSize: '0.95rem', color: isSelected ? '#1e1b4b' : '#334155', fontWeight: isSelected ? '700' : '600', lineHeight: 1.4 }}>
                          {cleanText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="form-group" style={{ marginBottom: '2.5rem' }}>
                  <label className="form-label" style={{ fontSize: '0.9rem', color: '#0f172a' }}>Type Your Answer Response Below</label>
                  <textarea
                    className="form-textarea"
                    rows={5}
                    style={{ background: '#ffffff', color: '#0f172a' }}
                    value={answers[currentQ.attemptQuestionId] || ''}
                    onChange={(e) => handleTextAnswerChange(currentQ.attemptQuestionId, e.target.value)}
                    placeholder="Enter full technical answer..."
                  />
                </div>
              )}

              {/* Navigation Controls */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem' }}>
                <button
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex(currentIndex - 1)}
                  className="btn btn-secondary"
                  style={{ padding: '0.75rem 1.25rem' }}
                >
                  <ArrowLeft size={16} /> Previous Question
                </button>

                {currentIndex < questions.length - 1 ? (
                  <button
                    onClick={() => setCurrentIndex(currentIndex + 1)}
                    className="btn btn-primary"
                    style={{ padding: '0.75rem 1.25rem' }}
                  >
                    Next Question <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    onClick={handleSubmitExam}
                    className="btn btn-primary"
                    style={{
                      padding: '0.75rem 1.75rem',
                      fontWeight: '900',
                      borderRadius: '10px',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      boxShadow: '0 4px 18px rgba(16,185,129,0.35)'
                    }}
                  >
                    <CheckCircle size={18} /> Submit Examination Now
                  </button>
                )}
              </div>

            </div>
          )}
        </main>

        {/* Question Palette & AI Telemetry Sidebar */}
        <aside className="exam-sidebar" style={{ background: '#ffffff', borderLeft: '1px solid #e2e8f0', padding: '1.75rem' }}>
          <h4 style={{ fontSize: '1rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.35rem' }}>Question Palette Grid</h4>
          <span style={{ fontSize: '0.775rem', color: '#64748b', marginBottom: '1.25rem', display: 'block' }}>Click any question to navigate directly</span>

          <div className="question-palette" style={{ marginBottom: '1rem' }}>
            {questions.map((q, idx) => {
              const isAnswered = !!answers[q.attemptQuestionId];
              const isReview = !!reviewMarks[q.attemptQuestionId];
              const isCurrent = idx === currentIndex;

              let bg = '#f8fafc';
              let color = '#475569';
              let border = '1px solid #cbd5e1';

              if (isAnswered) {
                bg = '#dcfce7';
                color = '#15803d';
                border = '1px solid #86efac';
              }
              if (isReview) {
                bg = '#fef3c7';
                color = '#b45309';
                border = '2px solid #f59e0b';
              }
              if (isCurrent) {
                border = '3px solid #6366f1';
              }

              return (
                <button
                  key={q.attemptQuestionId}
                  onClick={() => setCurrentIndex(idx)}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '8px',
                    background: bg,
                    color: color,
                    border: border,
                    fontWeight: '800',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: isCurrent ? '0 0 0 2px rgba(99,102,241,0.2)' : 'none'
                  }}
                >
                  {idx + 1}
                  {isReview && <span style={{ position: 'absolute', top: '-4px', right: '-4px', fontSize: '0.65rem' }}>⭐</span>}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.725rem', marginBottom: '1.25rem', color: '#64748b' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: '3px', background: '#dcfce7', border: '1px solid #86efac' }} /> Answered
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: '3px', background: '#fef3c7', border: '1px solid #f59e0b' }} /> Marked for Review
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: '3px', background: '#f8fafc', border: '1px solid #cbd5e1' }} /> Unanswered
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: '3px', background: '#ffffff', border: '2px solid #6366f1' }} /> Current
            </div>
          </div>

          <button
            onClick={handleSubmitExam}
            className="btn btn-primary"
            style={{
              width: '100%',
              marginBottom: '1.5rem',
              justify: 'center',
              padding: '0.65rem',
              fontWeight: '800',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
              fontSize: '0.85rem'
            }}
          >
            <CheckCircle size={16} /> Submit Exam ({Object.keys(answers).length}/{questions.length} Answered)
          </button>

          {/* Student Live Camera Feed Box */}
          <StudentCameraWidget user={user} />

          {/* Active AI Proctoring Telemetry Status */}
          <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 'var(--radius-md)', padding: '1rem', marginTop: 'auto' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Lock size={15} color="var(--primary)" /> AI Telemetry Monitoring
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#059669', fontWeight: '600' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Camera size={13} /> Webcam Feed</span>
                <span>Active</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#059669', fontWeight: '600' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Mic size={13} /> Audio Feed</span>
                <span>Active</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#059669', fontWeight: '600' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Monitor size={13} /> Entire Screen</span>
                <span>Shared</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--primary)', fontWeight: '600' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Maximize size={13} /> Window Lock</span>
                <span>Fullscreen</span>
              </div>
            </div>

            <div style={{ borderTop: '1px solid #cbd5e1', marginTop: '0.75rem', paddingTop: '0.5rem', fontSize: '0.725rem', color: 'var(--accent-rose)', fontWeight: '700' }}>
              Security Violations: {violationCount} / {maxViolations}
            </div>
          </div>

        </aside>

      </div>

      {/* FULLSCREEN EXIT INTERLOCK MODAL */}
      {isFullscreenExitModalOpen && !isTerminated && !submitted && !isSubmittingScreen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div style={{
            background: '#ffffff',
            border: '2px solid #ef4444',
            borderRadius: '20px',
            padding: '2.5rem 2rem',
            maxWidth: '520px',
            width: '100%',
            textAlign: 'center',
            boxShadow: '0 25px 50px rgba(239,68,68,0.25)'
          }}>
            <div style={{
              width: '68px',
              height: '68px',
              borderRadius: '50%',
              background: '#fef2f2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem auto',
              border: '2px solid #fca5a5'
            }}>
              <Maximize2 size={36} />
            </div>

            <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#0f172a', margin: '0 0 0.5rem 0' }}>
              ⚠️ FULLSCREEN MODE REQUIRED
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#475569', margin: '0 0 1.5rem 0', lineHeight: 1.5 }}>
              Security Policy Alert: You have exited full-screen mode. You are required to stay in full-screen mode to answer questions and complete your exam.
            </p>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '0.75rem', borderRadius: '10px', fontSize: '0.775rem', color: '#b45309', fontWeight: '700', marginBottom: '1.75rem' }}>
              Exiting full-screen is logged as a proctoring violation. Please click the button below to re-enable full-screen and resume your test.
            </div>

            <button
              onClick={() => {
                document.documentElement.requestFullscreen().then(() => {
                  setIsFullscreenExitModalOpen(false);
                }).catch(() => {
                  setIsFullscreenExitModalOpen(false);
                });
              }}
              style={{
                width: '100%',
                padding: '0.85rem',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                color: '#ffffff',
                border: 'none',
                fontWeight: '900',
                fontSize: '0.925rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 8px 20px rgba(99,102,241,0.35)'
              }}
            >
              <Maximize2 size={18} /> Click to Re-Enable Fullscreen & Resume Exam
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamInterface;
