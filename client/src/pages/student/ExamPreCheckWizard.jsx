import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import {
  ShieldCheck, Camera, Mic, Monitor, Maximize, Wifi, Clock, AlertTriangle,
  CheckCircle, XCircle, ChevronRight, Lock, BookOpen, User, Building, FileText, Send, Globe
} from 'lucide-react';

const formatCountdown = (ms) => {
  if (ms <= 0) return '00:00:00';
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((ms % (1000 * 60)) / 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const ExamPreCheckWizard = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const socket = useContext(SocketContext);

  const [step, setStep] = useState(1); // 1: Info, 2: Instructions, 3: Pre-Check, 4: Final Confirmation
  const [testData, setTestData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [serverTime, setServerTime] = useState(new Date());
  const [countdownMs, setCountdownMs] = useState(0);

  // Instructions agreement
  const [instructionsRead, setInstructionsRead] = useState(false);

  // Precheck Items State: 'pending' | 'checking' | 'passed' | 'failed'
  const [checks, setChecks] = useState({
    browser: 'pending',
    camera: 'pending',
    mic: 'pending',
    screen: 'pending',
    fullscreen: 'pending',
    network: 'pending',
    session: 'pending'
  });

  // Media preview streams & meters
  const [camStream, setCamStream] = useState(null);
  const [micStream, setMicStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [micVolume, setMicVolume] = useState(0);
  const videoRef = useRef(null);
  const audioContextRef = useRef(null);
  const animFrameRef = useRef(null);
  const isStartingRef = useRef(false); // prevents double-click race on "Start Exam"




  useEffect(() => {
    if (!testData?.startDate) return;
    const timer = setInterval(() => {
      const now = new Date();
      setServerTime(now);
      const startMs = new Date(testData.startDate).getTime();
      const diff = startMs - now.getTime();
      setCountdownMs(Math.max(0, diff));
    }, 1000);
    return () => clearInterval(timer);
  }, [testData]);

  const fetchPreCheckDetails = async (signal) => {
    try {
      setLoading(true);
      setError(null);
      const res = await API.get(`/student/exams/${testId}/precheck`, { signal });
      if (signal?.aborted) return;
      const { test, serverTime: sTime, canStart, examStatus, existingAttemptId } = res.data;

      setTestData(test);
      if (sTime) setServerTime(new Date(sTime));

      // If test already submitted, block reattempt
      if (res.data.existingAttemptStatus === 'SUBMITTED' || res.data.existingAttemptStatus === 'AUTO_SUBMITTED') {
        setError('You have already attempted and submitted this examination. Reattempts are strictly not permitted.');
        setLoading(false);
        return;
      }

      // If active attempt already in progress, redirect straight to exam interface
      if (canStart && res.data.existingAttemptStatus === 'IN_PROGRESS') {
        navigate(`/student/exam/${testId}`);
        return;
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
      setError(err.response?.data?.message || 'Failed to load examination details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchPreCheckDetails(controller.signal);
    return () => controller.abort();
  }, [testId]);
  useEffect(() => {
    const handleFSChange = () => {
      if (document.fullscreenElement) {
        setChecks(prev => ({ ...prev, fullscreen: 'passed' }));
      } else {
        setChecks(prev => ({ ...prev, fullscreen: 'pending' }));
      }
    };
    document.addEventListener('fullscreenchange', handleFSChange);
    return () => document.removeEventListener('fullscreenchange', handleFSChange);
  }, []);

  // ── Step 3: Run System Checks ─────────────────────────────────────────────
  const runSystemChecks = async () => {
    setChecks({
      browser: 'checking',
      camera: 'checking',
      mic: 'checking',
      screen: screenStream ? 'passed' : 'pending',
      fullscreen: document.fullscreenElement ? 'passed' : 'pending',
      network: 'checking',
      session: 'checking'
    });

    // 1. Browser Check
    const isSupportedBrowser = 'mediaDevices' in navigator && 'getDisplayMedia' in navigator.mediaDevices;
    await new Promise(r => setTimeout(r, 300));
    setChecks(prev => ({ ...prev, browser: isSupportedBrowser ? 'passed' : 'failed' }));

    // 2. Camera Check
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCamStream(stream);
      if (videoRef.current) videoRef.current.srcObject = stream;
      setChecks(prev => ({ ...prev, camera: 'passed' }));
    } catch (_) {
      setChecks(prev => ({ ...prev, camera: 'failed' }));
    }

    // 3. Microphone Check
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicStream(audioStream);
      setupAudioMeter(audioStream);
      setChecks(prev => ({ ...prev, mic: 'passed' }));
    } catch (_) {
      setChecks(prev => ({ ...prev, mic: 'failed' }));
    }

    // 4. Session & Network Check
    const isOnline = navigator.onLine;
    setChecks(prev => ({
      ...prev,
      network: isOnline ? 'passed' : 'failed',
      session: 'passed',
      screen: screenStream ? 'passed' : 'pending',
      fullscreen: document.fullscreenElement ? 'passed' : 'pending'
    }));
  };

  const setupAudioMeter = (stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      analyser.fftSize = 64;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateVolume = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        setMicVolume(Math.min(100, Math.round((avg / 128) * 100)));
        animFrameRef.current = requestAnimationFrame(updateVolume);
      };
      updateVolume();
    } catch (_) {}
  };

  const requestScreenShare = async () => {
    try {
      setChecks(prev => ({ ...prev, screen: 'checking' }));
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor' }
      });
      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings ? track.getSettings() : {};
      
      // Enforce Entire Screen sharing
      if (settings.displaySurface && settings.displaySurface !== 'monitor') {
        alert('Security Policy Alert: You MUST share your ENTIRE SCREEN (Monitor), not a browser tab or single window.');
        track.stop();
        setChecks(prev => ({ ...prev, screen: 'failed' }));
        return;
      }

      track.onended = () => {
        setChecks(prev => ({ ...prev, screen: 'failed' }));
        setScreenStream(null);
        window.__examScreenStream = null;
      };

      setScreenStream(stream);
      window.__examScreenStream = stream;
      setChecks(prev => ({ ...prev, screen: 'passed' }));
    } catch (err) {
      console.warn('[Screen Share Cancelled / Failed]', err);
      setChecks(prev => ({ ...prev, screen: 'failed' }));
    }
  };

  const requestFullscreenCheck = async () => {
    try {
      setChecks(prev => ({ ...prev, fullscreen: 'checking' }));
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      setChecks(prev => ({ ...prev, fullscreen: 'passed' }));
    } catch (err) {
      console.warn('[Fullscreen Request Error]', err);
      setChecks(prev => ({ ...prev, fullscreen: 'failed' }));
    }
  };

  const allMandatoryChecksPassed = 
    checks.browser === 'passed' &&
    checks.camera === 'passed' &&
    checks.mic === 'passed' &&
    checks.screen === 'passed' &&
    checks.fullscreen === 'passed' &&
    checks.network === 'passed';

  const handleStartExam = async () => {
    // Prevent double-click / race-click
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    try {
      setLoading(true);
      // Persist active streams for ExamInterface
      if (camStream) window.__examCamStream = camStream;
      if (micStream) window.__examMicStream = micStream;
      if (screenStream) window.__examScreenStream = screenStream;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

      navigate(`/student/exam/${testId}`);
    } catch (err) {
      alert('Failed to initiate exam attempt. Please try again.');
      isStartingRef.current = false;
      setLoading(false);
    }
  };

  // Show spinner while fetching OR while testData hasn't arrived yet
  if (loading || !testData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: '4px solid #6366f1', borderTopColor: 'transparent', animation: 'spin 1s linear infinite', margin: '0 auto 1rem auto' }} />
          <h3 style={{ color: '#0f172a', fontWeight: '700' }}>Loading Examination Details...</h3>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '2rem' }}>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '2.5rem', maxWidth: '500px', textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
          <AlertTriangle size={48} color="#ef4444" style={{ marginBottom: '1rem' }} />
          <h2 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.5rem' }}>Access Restricted</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{error}</p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                setError(null);
                setLoading(true);
                const controller = new AbortController();
                fetchPreCheckDetails(controller.signal);
              }}
              style={{ background: '#6366f1', color: '#ffffff', border: 'none', borderRadius: '10px', padding: '0.75rem 1.5rem', fontWeight: '700', cursor: 'pointer' }}
            >
              🔄 Retry
            </button>
            <button onClick={() => navigate('/student/dashboard')} style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem 1.5rem', fontWeight: '700', cursor: 'pointer' }}>
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLive = testData?.startDate
    ? new Date() >= new Date(testData.startDate) && new Date() <= new Date(testData.endDate || new Date(new Date(testData.startDate).getTime() + (testData.durationMinutes || 60) * 60000))
    : false;

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '2.5rem 1.5rem', fontFamily: "'Inter', sans-serif" }}>
      <div style={{ maxWidth: '840px', margin: '0 auto' }}>

        {/* Top Stepper Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', background: '#ffffff', padding: '1rem 1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 14px rgba(0,0,0,0.03)' }}>
          {[
            { num: 1, label: 'Exam Overview' },
            { num: 2, label: 'Instructions' },
            { num: 3, label: 'System Check' },
            { num: 4, label: 'Confirmation' }
          ].map((st, i) => (
            <div key={st.num} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: step === st.num ? 'linear-gradient(135deg,#6366f1,#4f46e5)' : step > st.num ? '#10b981' : '#f1f5f9',
                color: step >= st.num ? '#ffffff' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                fontWeight: '800',
                fontSize: '0.875rem'
              }}>
                {step > st.num ? '✓' : st.num}
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: step === st.num ? '800' : '600', color: step === st.num ? '#0f172a' : '#64748b' }}>
                {st.label}
              </span>
              {i < 3 && <ChevronRight size={16} color="#cbd5e1" style={{ marginLeft: '0.5rem' }} />}
            </div>
          ))}
        </div>

        {/* ── STEP 1: EXAM DETAILS HOME SCREEN ────────────────────────────────── */}
        {step === 1 && (
          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1.25rem' }}>
              <div>
                <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase' }}>
                  {testData.subject}
                </span>
                <h1 style={{ fontSize: '1.85rem', fontWeight: '900', color: '#0f172a', margin: '0.5rem 0 0.25rem 0' }}>{testData.testName}</h1>
                <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Building size={16} /> {testData.instituteName} · <User size={16} /> {testData.facultyName}
                </p>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span style={{
                  background: isLive ? '#dcfce7' : '#fffbeb',
                  color: isLive ? '#15803d' : '#b45309',
                  border: `1px solid ${isLive ? '#86efac' : '#fcd34d'}`,
                  padding: '0.35rem 0.85rem',
                  borderRadius: '999px',
                  fontSize: '0.8rem',
                  fontWeight: '800'
                }}>
                  ● {isLive ? 'LIVE NOW' : 'UPCOMING'}
                </span>
                {!isLive && countdownMs > 0 && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#6366f1', fontWeight: '800', fontFamily: 'monospace' }}>
                    Starts in: {formatCountdown(countdownMs)}
                  </div>
                )}
              </div>
            </div>

            {/* Test Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
              {[
                { label: 'Duration', val: `${testData.durationMinutes} Mins`, icon: <Clock size={20} color="#6366f1" /> },
                { label: 'Total Questions', val: testData.questionCount, icon: <BookOpen size={20} color="#10b981" /> },
                { label: 'Total Marks', val: `${testData.totalMarks} Marks`, icon: <FileText size={20} color="#f59e0b" /> },
                { label: 'Passing Criteria', val: `${testData.passingPercentage}% Marks`, icon: <CheckCircle size={20} color="#8b5cf6" /> }
              ].map((m, idx) => (
                <div key={idx} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem', textAlign: 'center' }}>
                  <div style={{ marginBottom: '0.35rem', display: 'flex', justifyContent: 'center' }}>{m.icon}</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0f172a' }}>{m.val}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>{m.label}</div>
                </div>
              ))}
            </div>

            {/* Proctoring Requirements Checklist */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem', marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '1rem' }}>
                🛡️ MANDATORY REMOTE PROCTORING REQUIREMENTS
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                {[
                  { label: 'Webcam Monitoring', req: testData.securityConfig?.cameraRequired, icon: <Camera size={16} /> },
                  { label: 'Audio & Microphone Monitoring', req: testData.securityConfig?.micRequired, icon: <Mic size={16} /> },
                  { label: 'Entire Screen Share Enforcement', req: testData.securityConfig?.screenShareRequired, icon: <Monitor size={16} /> },
                  { label: 'Strict Fullscreen Lock Mode', req: testData.securityConfig?.fullScreenRequired, icon: <Maximize size={16} /> }
                ].map((sec, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.85rem', color: sec.req ? '#0f172a' : '#94a3b8', fontWeight: '600' }}>
                    <span style={{ color: sec.req ? '#10b981' : '#cbd5e1' }}>{sec.icon}</span>
                    <span>{sec.label}: <strong style={{ color: sec.req ? '#15803d' : '#94a3b8' }}>{sec.req ? 'Required ✓' : 'Optional'}</strong></span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={!isLive}
              style={{
                width: '100%',
                padding: '0.9rem',
                borderRadius: '12px',
                border: 'none',
                background: isLive ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : '#cbd5e1',
                color: '#ffffff',
                fontSize: '1rem',
                fontWeight: '800',
                cursor: isLive ? 'pointer' : 'not-allowed',
                boxShadow: isLive ? '0 8px 24px rgba(99,102,241,0.3)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                gap: '0.5rem'
              }}
            >
              {isLive ? 'Proceed to Instructions →' : 'Waiting for Examination Window to Open...'}
            </button>
          </div>
        )}

        {/* ── STEP 2: INSTRUCTIONS SCREEN ────────────────────────────────────── */}
        {step === 2 && (
          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.04)' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.5rem' }}>Before You Begin Examination</h2>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>Please read all examination regulations carefully before proceeding to the system compatibility checklist.</p>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1.5rem', marginBottom: '1.75rem' }}>
              {[
                '✓ Keep your face fully visible to the webcam at all times.',
                '✓ Grant continuous camera and microphone permissions when requested.',
                '✓ Share your ENTIRE SCREEN (Monitor) when prompted.',
                '✓ Maintain the examination window in FULLSCREEN mode.',
                '✓ Do not switch tabs, minimize windows, or open other applications.',
                '✓ Do not attempt to close the browser or use additional devices/monitors.',
                '✓ Ensure a stable high-speed internet connection throughout the test.',
                '✓ Unsaved answers automatically sync with the server every second.'
              ].map((rule, i) => (
                <div key={i} style={{ fontSize: '0.875rem', color: '#334155', fontWeight: '600', padding: '0.5rem 0', borderBottom: i < 7 ? '1px solid #f1f5f9' : 'none' }}>
                  {rule}
                </div>
              ))}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.75rem 1rem', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: '10px', marginBottom: '1.75rem' }}>
              <input
                type="checkbox"
                checked={instructionsRead}
                onChange={e => setInstructionsRead(e.target.checked)}
                style={{ width: '18px', height: '18px', accentColor: '#6366f1', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.9rem', fontWeight: '700', color: '#3730a3' }}>
                I have read, understood, and agree to abide by all examination instructions & security policies.
              </span>
            </label>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => setStep(1)} style={{ flex: 1, padding: '0.85rem', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '10px', color: '#475569', fontWeight: '700', cursor: 'pointer' }}>
                ← Back
              </button>
              <button
                onClick={() => { setStep(3); runSystemChecks(); }}
                disabled={!instructionsRead}
                style={{
                  flex: 2,
                  padding: '0.85rem',
                  background: instructionsRead ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : '#cbd5e1',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#ffffff',
                  fontWeight: '800',
                  cursor: instructionsRead ? 'pointer' : 'not-allowed'
                }}
              >
                Proceed to System Compatibility Check →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: SYSTEM COMPATIBILITY CHECK ─────────────────────────────── */}
        {step === 3 && (
          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.04)' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.5rem' }}>System Compatibility Checklist</h2>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>Verify your hardware, browser permissions, and screen sharing before starting.</p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '2rem' }}>

              {/* Left Column: Interactive Check Items */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { key: 'browser', label: 'Supported Browser Engine', icon: <Globe size={18} /> },
                  { key: 'camera', label: 'Webcam Device Connected', icon: <Camera size={18} />, action: () => runSystemChecks() },
                  { key: 'mic', label: 'Microphone Device Connected', icon: <Mic size={18} />, action: () => runSystemChecks() },
                  { key: 'screen', label: 'Entire Screen Share (Monitor)', icon: <Monitor size={18} />, action: requestScreenShare, btnLabel: '🖥️ Click to Share Screen' },
                  { key: 'fullscreen', label: 'Fullscreen Mode Active', icon: <Maximize size={18} />, action: requestFullscreenCheck, btnLabel: '⛶ Click for Fullscreen' },
                  { key: 'network', label: 'Network Connection Stable', icon: <Wifi size={18} /> }
                ].map((item) => {
                  const status = checks[item.key] || 'pending';
                  const isPassed = status === 'passed';
                  const isChecking = status === 'checking';
                  const isFailed = status === 'failed';
                  const isPending = status === 'pending';

                  return (
                    <div key={item.key} style={{
                      display: 'flex',
                      alignItems: 'center',
                      justify: 'space-between',
                      padding: '0.85rem 1rem',
                      background: '#f8fafc',
                      border: `1px solid ${isPassed ? '#86efac' : isFailed ? '#fca5a5' : isPending ? '#818cf8' : '#cbd5e1'}`,
                      borderRadius: '12px',
                      transition: 'all 0.2s ease'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.875rem', fontWeight: '700', color: '#0f172a' }}>
                        <span style={{ color: '#6366f1' }}>{item.icon}</span>
                        <span>{item.label}</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {isChecking && (
                          <span style={{ fontSize: '0.75rem', color: '#4f46e5', fontWeight: '800' }}>Checking…</span>
                        )}

                        {isPassed && (
                          <span style={{ fontSize: '0.75rem', background: '#dcfce7', color: '#15803d', padding: '0.25rem 0.75rem', borderRadius: '999px', fontWeight: '800' }}>
                            Passed ✓
                          </span>
                        )}

                        {(isPending || isFailed) && item.action && (
                          <button
                            onClick={item.action}
                            style={{
                              fontSize: '0.75rem',
                              background: isFailed ? '#fee2e2' : 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                              color: isFailed ? '#dc2626' : '#ffffff',
                              border: isFailed ? '1px solid #fca5a5' : 'none',
                              padding: '0.35rem 0.85rem',
                              borderRadius: '8px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              boxShadow: isFailed ? 'none' : '0 2px 8px rgba(99,102,241,0.25)'
                            }}
                          >
                            {isFailed ? (item.key === 'screen' ? '🔄 Retry Screen Share' : item.key === 'fullscreen' ? '🔄 Retry Fullscreen' : 'Retry / Grant') : (item.btnLabel || 'Grant Access')}
                          </button>
                        )}

                        {(isPending || isFailed) && !item.action && (
                          <span style={{ fontSize: '0.75rem', color: isFailed ? '#dc2626' : '#94a3b8', fontWeight: '700' }}>
                            {isFailed ? 'Failed ❌' : 'Pending'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Column: Live Camera & Mic Preview Box */}
              <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h4 style={{ fontSize: '0.825rem', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase', marginBottom: '0.75rem' }}>LIVE MEDIA PREVIEW</h4>
                  <div style={{ width: '100%', height: '170px', background: '#0f172a', borderRadius: '10px', overflow: 'hidden', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    {checks.camera !== 'passed' && (
                      <div style={{ color: '#94a3b8', fontSize: '0.8rem', textAlign: 'center', padding: '1rem' }}>
                        Camera Preview Unavailable.<br />Click 'Retry / Grant' to enable camera access.
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Mic Volume Level Bar */}
                <div style={{ marginTop: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>
                    <span>Microphone Input Volume</span>
                    <span style={{ color: micVolume > 10 ? '#15803d' : '#94a3b8' }}>{micVolume}% Level</span>
                  </div>
                  <div style={{ background: '#e2e8f0', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                    <div style={{ width: `${micVolume}%`, height: '100%', background: 'linear-gradient(90deg,#10b981,#059669)', transition: 'width 0.1s linear' }} />
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => setStep(2)} style={{ flex: 1, padding: '0.85rem', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '10px', color: '#475569', fontWeight: '700', cursor: 'pointer' }}>
                ← Back
              </button>
              <button
                onClick={() => setStep(4)}
                disabled={!allMandatoryChecksPassed}
                style={{
                  flex: 2,
                  padding: '0.85rem',
                  background: allMandatoryChecksPassed ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : '#cbd5e1',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#ffffff',
                  fontWeight: '800',
                  cursor: allMandatoryChecksPassed ? 'pointer' : 'not-allowed'
                }}
              >
                Proceed to Final Confirmation →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: FINAL EXAM CONFIRMATION ──────────────────────────────────── */}
        {step === 4 && (
          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.04)', textAlign: 'center' }}>
            <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'linear-gradient(135deg, #dcfce7, #bbf7d0)', border: '2px solid #86efac', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
              <ShieldCheck size={40} color="#15803d" />
            </div>

            <h2 style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0f172a', margin: '0 0 0.4rem 0' }}>Ready to Start Examination?</h2>
            <p style={{ color: '#64748b', fontSize: '0.925rem', marginBottom: '2rem' }}>All hardware, browser, and security checks have passed. Once you click Start Exam, your session will be locked.</p>

            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.5rem', textAlign: 'left', marginBottom: '2rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>Candidate Name</div>
                <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a' }}>{user?.name}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>Examination</div>
                <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#6366f1' }}>{testData.testName}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>Allocated Duration</div>
                <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a' }}>{testData.durationMinutes} Minutes</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>Question Snapshot</div>
                <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a' }}>{testData.questionCount} Questions</div>
              </div>
            </div>

            <button
              onClick={handleStartExam}
              style={{
                width: '100%',
                padding: '1rem',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                fontSize: '1.1rem',
                fontWeight: '900',
                cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(16,185,129,0.35)',
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                gap: '0.5rem'
              }}
            >
              🚀 START EXAMINATION NOW
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default ExamPreCheckWizard;
