import React, { useState, useEffect, useRef } from 'react';
import API from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import {
  Video,
  Search,
  Filter,
  Calendar,
  Clock,
  Play,
  Pause,
  Maximize2,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Shield,
  FileText,
  Download,
  Eye,
  RefreshCw,
  Award,
  Layers
} from 'lucide-react';

const ExamRecordings = () => {
  const [stats, setStats] = useState({ totalRecordings: 0, todayExams: 0, flaggedSessions: 0 });
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [studentName, setStudentName] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [recordingStatus, setRecordingStatus] = useState('All');
  const [proctoringStatus, setProctoringStatus] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Exam List for filter dropdown
  const [examOptions, setExamOptions] = useState([]);

  // Detail / Review Modal State
  const [selectedRecordingId, setSelectedRecordingId] = useState(null);
  const [recordingDetail, setRecordingDetail] = useState(null);
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [allSegments, setAllSegments] = useState([]);
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0);
  const [isContinuousPlayback, setIsContinuousPlayback] = useState(true);

  // Video Player Controls State
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  // Faculty Review Form State
  const [reviewStatus, setReviewStatus] = useState('no_issue');
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const activeSegment = (allSegments && allSegments[currentSegmentIndex]) || recordingDetail;
  const rawApiBase = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_BACKEND_URL || '';
  const apiBase = rawApiBase.endsWith('/api') ? rawApiBase : (rawApiBase ? `${rawApiBase.replace(/\/$/, '')}/api` : '/api');

  const getStreamUrl = (segment) => {
    if (!segment) return '';
    if (segment._id) {
      return `${apiBase}/exam-recordings/stream?segmentId=${segment._id}`;
    }
    if (segment.filePath && segment.filePath.startsWith('http')) {
      return segment.filePath;
    }
    if (segment.filePath) {
      return `${apiBase}/exam-recordings/stream?filePath=${encodeURIComponent(segment.filePath)}`;
    }
    return '';
  };

  const activePath = getStreamUrl(activeSegment);

  useEffect(() => {
    fetchExamsList();
    fetchRecordings();
  }, []);

  const fetchExamsList = async () => {
    try {
      const res = await API.get('/faculty/tests');
      setExamOptions(res.data.tests || []);
    } catch (err) {
      console.error('[Fetch Exams Error]', err);
    }
  };

  const fetchRecordings = async () => {
    setLoading(true);
    try {
      const params = {};
      if (studentName) params.studentName = studentName;
      if (selectedExamId) params.examId = selectedExamId;
      if (selectedSubject !== 'All') params.subject = selectedSubject;
      if (recordingStatus !== 'All') params.recordingStatus = recordingStatus;
      if (proctoringStatus !== 'All') params.proctoringStatus = proctoringStatus;
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;

      const res = await API.get('/exam-recordings', { params });
      setStats(res.data.stats || { totalRecordings: 0, todayExams: 0, flaggedSessions: 0 });
      setRecordings(res.data.recordings || []);
    } catch (err) {
      console.error('[Fetch Recordings Error]', err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setStudentName('');
    setSelectedExamId('');
    setSelectedSubject('All');
    setRecordingStatus('All');
    setProctoringStatus('All');
    setFromDate('');
    setToDate('');
    setTimeout(fetchRecordings, 100);
  };

  const handleOpenReviewModal = async (recordingId) => {
    setSelectedRecordingId(recordingId);
    setDetailLoading(true);
    setCurrentSegmentIndex(0);
    setIsContinuousPlayback(true);
    try {
      const res = await API.get(`/exam-recordings/${recordingId}`);
      setRecordingDetail(res.data.recording);
      setAllSegments(res.data.allSegments && res.data.allSegments.length > 0 ? res.data.allSegments : [res.data.recording]);
      setTimelineEvents(res.data.timelineEvents || []);

      const currentRev = res.data.recording?.review;
      setReviewStatus(currentRev?.reviewStatus || 'no_issue');
      setReviewRemarks(currentRev?.remarks || '');
    } catch (err) {
      console.error('[Fetch Recording Detail Error]', err);
      alert('Failed to load recording details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseModal = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setSelectedRecordingId(null);
    setRecordingDetail(null);
    setAllSegments([]);
    setCurrentSegmentIndex(0);
    setTimelineEvents([]);
    setIsPlaying(false);
  };

  // Video Player Control Handlers
  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setDuration(videoRef.current.duration || 0);
    }
  };

  const handleSeek = (e) => {
    const time = Number(e.target.value);
    setCurrentTime(time);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  };

  const handleJumpToEvent = (offsetSeconds) => {
    if (videoRef.current) {
      videoRef.current.currentTime = offsetSeconds;
      setCurrentTime(offsetSeconds);
      if (!isPlaying) {
        videoRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = (e) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      setIsMuted(val === 0);
    }
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!selectedRecordingId) return;
    setSavingReview(true);
    try {
      const res = await API.patch(`/exam-recordings/${selectedRecordingId}/review`, {
        reviewStatus,
        remarks: reviewRemarks
      });
      alert('Success! Faculty review saved to database.');
      setRecordingDetail(res.data.recording);
      fetchRecordings();
    } catch (err) {
      console.error('[Save Review Error]', err);
      alert('Failed to save review. Please try again.');
    } finally {
      setSavingReview(false);
    }
  };

  const formatSeconds = (secs) => {
    if (!secs || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const getProctoringBadge = (status) => {
    switch (status) {
      case 'Terminated':
        return <span style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>⛔ Terminated</span>;
      case 'Suspicious':
        return <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>⚠️ Suspicious</span>;
      case 'Warning':
        return <span style={{ background: '#e0e7ff', color: '#4338ca', border: '1px solid #c7d2fe', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>⚡ Warning</span>;
      default:
        return <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>✓ Normal</span>;
    }
  };

  return (
    <div className="page-body" style={{ background: '#f8fafc', padding: '2rem 3rem', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        
        {/* Header Title */}
        <div style={{ marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Video color="var(--primary)" size={28} /> Exam Screen Recordings & Review
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
              Audit recorded exam candidate screens, review interactive AI proctoring timelines, and record faculty review decisions.
            </p>
          </div>
          <button onClick={fetchRecordings} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
            <RefreshCw size={15} /> Refresh List
          </button>
        </div>

        {/* ── 1. Top Summary Stat Cards ────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          <StatCard
            title="Total Recordings"
            value={stats.totalRecordings}
            icon={Video}
            color="#6366f1"
          />
          <StatCard
            title="Today's Exam Recordings"
            value={stats.todayExams}
            icon={Calendar}
            color="#10b981"
          />
          <StatCard
            title="Flagged / Suspicious Sessions"
            value={stats.flaggedSessions}
            icon={AlertTriangle}
            color="#ef4444"
          />
        </div>

        {/* ── 2. Search & Filter Bar ──────────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.5rem', marginBottom: '1.75rem', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '0.875rem', fontWeight: '700', color: '#0f172a', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={16} color="var(--primary)" /> Filter & Search Recordings
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', alignItems: 'end' }}>
            {/* Student Name */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>Student Name</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search student..."
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  style={{ paddingLeft: '2.1rem', fontSize: '0.85rem' }}
                />
                <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>

            {/* Select Exam */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>Select Exam</label>
              <select className="form-select" value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} style={{ fontSize: '0.85rem' }}>
                <option value="">All Examinations</option>
                {examOptions.map(ex => (
                  <option key={ex._id} value={ex._id}>{ex.testName} ({ex.subject})</option>
                ))}
              </select>
            </div>

            {/* Recording Status */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>Recording Status</label>
              <select className="form-select" value={recordingStatus} onChange={(e) => setRecordingStatus(e.target.value)} style={{ fontSize: '0.85rem' }}>
                <option value="All">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            {/* Proctoring Status */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>Proctoring Status</label>
              <select className="form-select" value={proctoringStatus} onChange={(e) => setProctoringStatus(e.target.value)} style={{ fontSize: '0.85rem' }}>
                <option value="All">All Indicators</option>
                <option value="Normal">Normal</option>
                <option value="Warning">Warning</option>
                <option value="Suspicious">Suspicious</option>
                <option value="Terminated">Terminated</option>
              </select>
            </div>

            {/* From Date */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>From Date</label>
              <input type="date" className="form-input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ fontSize: '0.85rem' }} />
            </div>

            {/* To Date */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>To Date</label>
              <input type="date" className="form-input" value={toDate} onChange={(e) => setToDate(e.target.value)} style={{ fontSize: '0.85rem' }} />
            </div>
          </div>

          {/* Action Filter Buttons */}
          <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button onClick={handleResetFilters} className="btn btn-outline" style={{ fontSize: '0.825rem' }}>Reset Filters</button>
            <button onClick={fetchRecordings} className="btn btn-primary" style={{ fontSize: '0.825rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Search size={14} /> Search Recordings
            </button>
          </div>
        </div>

        {/* ── 3. Recordings Table ─────────────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#475569', fontWeight: '700' }}>
                <th style={{ padding: '0.9rem 1.25rem' }}>Student</th>
                <th style={{ padding: '0.9rem 1rem' }}>Exam</th>
                <th style={{ padding: '0.9rem 1rem' }}>Subject</th>
                <th style={{ padding: '0.9rem 1rem' }}>Date</th>
                <th style={{ padding: '0.9rem 1rem' }}>Start Time</th>
                <th style={{ padding: '0.9rem 1rem' }}>Duration</th>
                <th style={{ padding: '0.9rem 1rem' }}>Status</th>
                <th style={{ padding: '0.9rem 1rem' }}>Proctoring</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                    Loading screen recordings list…
                  </td>
                </tr>
              ) : recordings.length > 0 ? (
                recordings.map((rec) => {
                  const startDateObj = new Date(rec.startedAt);
                  const dateStr = startDateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });
                  const timeStr = startDateObj.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
                  const durationMins = Math.round((rec.durationSeconds || 0) / 60);

                  return (
                    <tr key={rec._id} style={{ borderBottom: '1px solid #e2e8f0', transition: 'background 0.2s ease' }}>
                      <td style={{ padding: '0.9rem 1.25rem', fontWeight: '700', color: '#0f172a' }}>
                        <div>{rec.studentName}</div>
                        <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '500' }}>{rec.studentId?.email || rec.studentId?.studentIdStr || ''}</div>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#334155', fontWeight: '600' }}>
                        <div>{rec.examName}</div>
                        <div style={{ fontSize: '0.725rem', color: '#059669', fontWeight: '700', marginTop: '0.15rem' }}>
                          <code style={{ background: '#ecfdf5', padding: '0.1rem 0.4rem', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                            TEST ID: {rec.testCode || rec.testIdStr || (rec.examId?._id ? String(rec.examId._id).slice(-6).toUpperCase() : (rec.examId ? String(rec.examId).slice(-6).toUpperCase() : 'EXAM_SYS'))}
                          </code>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#6366f1', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.25rem' }}>
                          <Layers size={12} /> {rec.segmentCount || 1} {rec.segmentCount === 1 ? 'Segment Preserved' : 'Segments Preserved'}
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#64748b' }}>
                        {rec.subject}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>
                        {dateStr}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>
                        {timeStr}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>
                        {durationMins} min total
                      </td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        <span style={{ textTransform: 'capitalize', background: '#f1f5f9', color: '#475569', padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.725rem', fontWeight: '700' }}>
                          {rec.recordingStatus}
                        </span>
                      </td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        {getProctoringBadge(rec.proctoringStatus)}
                      </td>
                      <td style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>
                        <button
                          onClick={() => handleOpenReviewModal(rec._id)}
                          className="btn btn-primary"
                          style={{ padding: '0.4rem 0.85rem', fontSize: '0.775rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                        >
                          <Eye size={13} /> View Recording
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} style={{ padding: '4rem 2rem', textAlign: 'center', color: '#94a3b8' }}>
                    <Video size={40} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
                    <div style={{ fontSize: '1rem', fontWeight: '700', color: '#475569' }}>No Screen Recordings Found</div>
                    <p style={{ fontSize: '0.825rem', margin: '0.25rem 0 0 0' }}>Adjust filter parameters or wait for candidates to complete exam attempts.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* ── 4. Recording Player & Review Modal ────────────────────── */}
      <Modal
        isOpen={!!selectedRecordingId}
        onClose={handleCloseModal}
        title={`Exam Session Recording Review — ${recordingDetail?.studentName || ''}`}
        maxWidth="1150px"
        style={{ maxWidth: '1150px', width: '95vw' }}
      >
        {detailLoading || !recordingDetail ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
            Loading recording video player & timeline…
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(280px, 340px)', gap: '1.5rem', width: '100%' }}>
              
              {/* Left Column: Video Player & Event Timeline */}
              <div>
                
                {/* Multi-Segment Playlist Selector Bar */}
                {allSegments.length > 1 && (
                  <div style={{ marginBottom: '1rem', background: '#0f172a', borderRadius: '12px', padding: '0.75rem 1rem', border: '1px solid #1e293b' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Layers size={14} color="#818cf8" /> Recording Segments ({allSegments.length} Preserved Sessions)
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsContinuousPlayback(!isContinuousPlayback)}
                        style={{ background: isContinuousPlayback ? '#15803d' : '#334155', color: '#ffffff', border: 'none', padding: '0.2rem 0.65rem', borderRadius: '6px', fontSize: '0.675rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        {isContinuousPlayback ? '▶️ Auto-Play Playlist: ON' : '⏸️ Auto-Play Playlist: OFF'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
                      {allSegments.map((seg, idx) => {
                        const isActive = idx === currentSegmentIndex;
                        const segMins = Math.floor((seg.durationSeconds || 0) / 60);
                        const segSecs = Math.floor((seg.durationSeconds || 0) % 60);
                        const durLabel = `${segMins}:${String(segSecs).padStart(2, '0')}`;
                        return (
                          <button
                            key={seg._id || idx}
                            onClick={() => {
                              setCurrentSegmentIndex(idx);
                              if (videoRef.current) {
                                setTimeout(() => {
                                  videoRef.current.play().catch(() => {});
                                  setIsPlaying(true);
                                }, 200);
                              }
                            }}
                            style={{
                              flexShrink: 0,
                              background: isActive ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : '#1e293b',
                              color: isActive ? '#ffffff' : '#94a3b8',
                              border: isActive ? '1px solid #818cf8' : '1px solid #334155',
                              padding: '0.45rem 0.85rem',
                              borderRadius: '8px',
                              fontSize: '0.75rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              textAlign: 'left',
                              boxShadow: isActive ? '0 4px 12px rgba(99,102,241,0.35)' : 'none'
                            }}
                          >
                            <div>{seg.segmentTitle || `Segment ${idx + 1}`}</div>
                            <div style={{ fontSize: '0.65rem', opacity: 0.85, marginTop: '0.15rem' }}>
                              ⏱️ {durLabel} · {seg.proctoringStatus || 'Completed'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* HTML5 Video Player Container */}
                <div style={{ background: '#090d16', borderRadius: '12px', overflow: 'hidden', border: '1px solid #1e293b', marginBottom: '1.25rem' }}>
                  <video
                    ref={videoRef}
                    src={activePath}
                    onTimeUpdate={handleTimeUpdate}
                    onEnded={() => {
                      if (isContinuousPlayback && currentSegmentIndex < allSegments.length - 1) {
                        const nextIdx = currentSegmentIndex + 1;
                        setCurrentSegmentIndex(nextIdx);
                        setTimeout(() => {
                          if (videoRef.current) {
                            videoRef.current.play().catch(() => {});
                            setIsPlaying(true);
                          }
                        }, 300);
                      } else {
                        setIsPlaying(false);
                      }
                    }}
                    controls={false}
                    playsInline
                    style={{ width: '100%', height: '340px', background: '#000', objectFit: 'contain' }}
                  />

                  {/* Video Controls Bar */}
                  <div style={{ background: '#0f172a', padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {/* Seek Progress Bar */}
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={handleSeek}
                      style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer', height: '5px' }}
                    />

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', fontSize: '0.8rem', flexWrap: 'wrap', gap: '0.65rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <button onClick={togglePlay} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                        </button>

                        <span>{formatSeconds(currentTime)} / {formatSeconds(duration)}</span>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem' }}>
                          <button onClick={toggleMute} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                          </button>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.1}
                            value={isMuted ? 0 : volume}
                            onChange={handleVolumeChange}
                            style={{ width: '60px', accentColor: '#fff', cursor: 'pointer' }}
                          />
                        </div>
                      </div>

                      {/* Speed Selector & Download */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontSize: '0.725rem', color: '#94a3b8' }}>Speed:</span>
                        {[0.75, 1, 1.25, 1.5, 2].map(spd => (
                          <button
                            key={spd}
                            onClick={() => handleSpeedChange(spd)}
                            style={{
                              background: playbackSpeed === spd ? 'var(--primary)' : 'rgba(255,255,255,0.1)',
                              color: '#fff',
                              border: 'none',
                              padding: '0.15rem 0.45rem',
                              borderRadius: '4px',
                              fontSize: '0.7rem',
                              cursor: 'pointer',
                              fontWeight: '700'
                            }}
                          >
                            {spd}x
                          </button>
                        ))}

                        <a href={activePath} download className="btn btn-outline" style={{ padding: '0.2rem 0.5rem', color: '#fff', borderColor: '#475569', fontSize: '0.7rem', marginLeft: '0.5rem' }}>
                          <Download size={12} /> Download
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

              {/* Candidate Info Summary Bar */}
              <div style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '0.85rem 1rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#334155' }}>
                <div><strong>Student:</strong> {recordingDetail.studentName}</div>
                <div><strong>Exam:</strong> {recordingDetail.examName}</div>
                <div><strong>Subject:</strong> {recordingDetail.subject}</div>
                <div><strong>Started:</strong> {new Date(recordingDetail.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
              </div>

              {/* ── Proctoring Event Timeline ────────────────────────────── */}
              <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1rem' }}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} color="var(--primary)" /> Proctoring Event Timeline (Click to Seek Video)
                </h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '220px', overflowY: 'auto' }}>
                  {timelineEvents.length > 0 ? (
                    timelineEvents.map((evt) => (
                      <div
                        key={evt.eventId}
                        onClick={() => handleJumpToEvent(evt.offsetSeconds)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: evt.severity === 'CRITICAL' ? '#fef2f2' : evt.severity === 'WARNING' ? '#fffbeb' : '#f8fafc',
                          border: `1px solid ${evt.severity === 'CRITICAL' ? '#fca5a5' : evt.severity === 'WARNING' ? '#fcd34d' : '#e2e8f0'}`,
                          borderRadius: '8px',
                          padding: '0.55rem 0.85rem',
                          cursor: 'pointer',
                          transition: 'transform 0.15s ease, boxShadow 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ background: 'var(--primary)', color: '#fff', fontSize: '0.675rem', fontWeight: '800', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                            {formatSeconds(evt.offsetSeconds)}
                          </span>
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#0f172a' }}>{evt.title}</div>
                            <div style={{ fontSize: '0.725rem', color: '#64748b' }}>{evt.description}</div>
                          </div>
                        </div>

                        <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: '600' }}>
                          {evt.timestamp}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8', textAlign: 'center', padding: '1rem' }}>
                      No proctoring events recorded for this session.
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Right Column: Proctoring Summary & Faculty Review Form */}
            <div>
              
              {/* ── Proctoring Summary Panel ───────────────────────────── */}
              <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Shield size={16} color="var(--primary)" /> Proctoring Summary
                </h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.8rem', color: '#334155', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Fullscreen Exits</span>
                    <strong>{recordingDetail.proctoringSummary?.fullscreenExits || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Tab Switches</span>
                    <strong>{recordingDetail.proctoringSummary?.tabSwitches || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Face Not Detected</span>
                    <strong>{recordingDetail.proctoringSummary?.faceWarnings || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Multiple Faces</span>
                    <strong>{recordingDetail.proctoringSummary?.multipleFaceWarnings || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '0.45rem', fontWeight: '700' }}>
                    <span>Suspicious Events</span>
                    <strong style={{ color: '#dc2626' }}>{recordingDetail.proctoringSummary?.suspiciousEvents || 0}</strong>
                  </div>
                </div>

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.65rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Calculated Indicator</div>
                  {getProctoringBadge(recordingDetail.proctoringStatus)}
                </div>
              </div>

              {/* ── Faculty Review Form ─────────────────────────────────── */}
              <form onSubmit={handleSaveReview} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Award size={16} color="var(--primary)" /> Faculty Review & Decision
                </h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                  {[
                    ['no_issue', '☐ No Issue (Valid Exam)'],
                    ['minor_violation', '☐ Minor Violation (Warning)'],
                    ['suspicious_activity', '☐ Suspicious Activity (Investigate)'],
                    ['confirmed_violation', '☐ Confirmed Rule Violation (Invalidated)']
                  ].map(([val, label]) => (
                    <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: '#334155', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="reviewStatus"
                        value={val}
                        checked={reviewStatus === val}
                        onChange={(e) => setReviewStatus(e.target.value)}
                      />
                      {label}
                    </label>
                  ))}
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '0.35rem' }}>Reviewer Remarks</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder="Enter official faculty review remarks…"
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    style={{ fontSize: '0.8rem' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingReview}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', fontSize: '0.825rem' }}
                >
                  {savingReview ? 'Saving Review…' : 'Save Review Decision'}
                </button>
              </form>

            </div>

          </div>
        )}
      </Modal>

    </div>
  );
};

export default ExamRecordings;
