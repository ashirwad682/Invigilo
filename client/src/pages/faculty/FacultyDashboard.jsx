import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { SocketContext } from '../../context/SocketContext';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import {
  FileText,
  Plus,
  HelpCircle,
  Video,
  Film,
  Users,
  Award,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  Clock,
  RotateCcw,
  Edit3,
  Trash2,
  Eye,
  CheckSquare,
  Search,
  BookOpen,
  BarChart2,
  TrendingUp,
  AlertCircle,
  GraduationCap
} from 'lucide-react';

const FacultyDashboard = () => {
  const [stats, setStats] = useState({});
  const [tests, setTests] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resumingId, setResumingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusTab, setSelectedStatusTab] = useState('ALL');

  const navigate = useNavigate();
  const socket = useContext(SocketContext);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Listen for real-time socket updates
  useEffect(() => {
    if (!socket) return;

    const handleRefresh = () => fetchDashboardData();
    socket.on('student-terminated', handleRefresh);
    socket.on('student-submitted', handleRefresh);
    socket.on('student-exam-resumed', handleRefresh);

    return () => {
      socket.off('student-terminated', handleRefresh);
      socket.off('student-submitted', handleRefresh);
      socket.off('student-exam-resumed', handleRefresh);
    };
  }, [socket]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [dashRes, testsRes, liveRes] = await Promise.all([
        API.get('/faculty/dashboard'),
        API.get('/faculty/tests'),
        API.get('/proctoring/live-feed').catch(() => ({ data: { activeSessions: [] } }))
      ]);

      setStats(dashRes.data.stats || {});
      setTests(testsRes.data.tests || []);

      const active = liveRes.data?.activeSessions || [];
      const terminated = active.filter(s => s.status === 'TERMINATED');
      setPendingApprovals(terminated);
    } catch (err) {
      console.error('[Faculty Dashboard Error]', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveAndResume = async (session) => {
    try {
      setResumingId(session.attemptId);
      await API.post('/proctoring/resume', { attemptId: session.attemptId });
      if (socket) {
        socket.emit('resume-student-exam', { attemptId: session.attemptId });
      }
      alert(`Success! Approved and resumed exam for candidate ${session.studentName}. Student screen has been unblocked.`);
      fetchDashboardData();
    } catch (err) {
      console.error('[Resume Error]', err);
      alert(err.response?.data?.message || 'Failed to resume exam');
    } finally {
      setResumingId(null);
    }
  };

  const handleDeleteTest = async (testId) => {
    if (!window.confirm('Are you sure you want to delete this examination? This will remove all associated attempt records.')) return;
    try {
      await API.delete(`/faculty/tests/${testId}`);
      alert('Examination deleted successfully.');
      fetchDashboardData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete test');
    }
  };

  const filteredTests = tests.filter(t => {
    const matchesSearch = !searchQuery || t.testName.toLowerCase().includes(searchQuery.toLowerCase()) || (t.subject || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = selectedStatusTab === 'ALL' || t.status?.toUpperCase() === selectedStatusTab;
    return matchesSearch && matchesTab;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Live':
        return <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>● LIVE ACTIVE</span>;
      case 'Scheduled':
        return <span style={{ background: '#e0e7ff', color: '#4338ca', border: '1px solid #c7d2fe', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>🗓 SCHEDULED</span>;
      default:
        return <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>✓ COMPLETED</span>;
    }
  };

  return (
    <div className="page-body" style={{ background: '#f8fafc', padding: '2rem 3rem', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        
        {/* ── 1. Top Welcome Hero Banner ─────────────────────────────────── */}
        <div style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
          borderRadius: '20px',
          padding: '2.25rem 2.75rem',
          color: '#ffffff',
          marginBottom: '2rem',
          boxShadow: '0 10px 40px rgba(15,23,42,0.22)',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          justify: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.75rem',
          border: '1px solid rgba(255, 255, 255, 0.1)'
        }}>
          {/* Decorative Glow Circle Accent */}
          <div style={{
            position: 'absolute',
            top: '-50px',
            right: '-50px',
            width: '250px',
            height: '250px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.25) 0%, rgba(0,0,0,0) 70%)',
            pointerEvents: 'none'
          }} />

          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(99, 102, 241, 0.25)',
              border: '1px solid rgba(165, 180, 252, 0.4)',
              padding: '0.3rem 0.85rem',
              borderRadius: '999px',
              fontSize: '0.775rem',
              fontWeight: '800',
              color: '#c7d2fe',
              marginBottom: '0.75rem',
              backdropFilter: 'blur(8px)'
            }}>
              <ShieldCheck size={15} color="#818cf8" />
              <span>Invigilo Command Engine</span>
              <span style={{ opacity: 0.5 }}>|</span>
              <span style={{ color: '#34d399', fontWeight: '800' }}>● AI Engine Online</span>
            </div>

            <h1 style={{ fontSize: '2.1rem', fontWeight: '900', margin: 0, letterSpacing: '-0.025em', color: '#ffffff' }}>
              Faculty Operations & Command Center
            </h1>

            <p style={{ fontSize: '0.9rem', color: '#cbd5e1', margin: '0.5rem 0 0 0', maxWidth: '640px', lineHeight: '1.5' }}>
              Real-time examination management, automated AI proctoring oversight, question paper authoring, and comprehensive candidate performance evaluation.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', position: 'relative', zIndex: 2 }}>
            <button
              onClick={() => navigate('/faculty/tests/create')}
              className="btn btn-primary"
              style={{
                padding: '0.75rem 1.4rem',
                fontSize: '0.875rem',
                fontWeight: '800',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 18px rgba(99,102,241,0.45)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <Plus size={18} /> Create Proctored Exam
            </button>

            <button
              onClick={() => navigate('/faculty/proctoring')}
              style={{
                padding: '0.75rem 1.4rem',
                fontSize: '0.875rem',
                fontWeight: '800',
                background: 'rgba(255, 255, 255, 0.12)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: '#ffffff',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <Video size={18} color="#a5b4fc" /> Live Proctor Grid
            </button>
          </div>
        </div>

        {/* ── 2. Hero Analytics Stat Cards (5 Columns) ────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          <StatCard
            title="Total Institute Students"
            value={stats.totalStudents || 0}
            icon={GraduationCap}
            color="#2563eb"
          />
          <StatCard
            title="Total Authored Exams"
            value={stats.totalTestsCreated || tests.length || 0}
            icon={FileText}
            color="#6366f1"
          />
          <StatCard
            title="Live & Active Exams"
            value={stats.activeExams || tests.filter(t => t.status === 'Live').length || 0}
            icon={Video}
            color="#10b981"
          />
          <StatCard
            title="Candidates Attempted"
            value={stats.studentsAttempted || 0}
            icon={Users}
            color="#f59e0b"
          />
          <StatCard
            title="Class Avg Performance"
            value={`${stats.avgScore || 0}%`}
            icon={TrendingUp}
            color="#8b5cf6"
          />
        </div>



        {/* ── 3. Institute Student Participation & Enrollment Bar ─────── */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #cbd5e1',
          borderRadius: '16px',
          padding: '1.25rem 1.75rem',
          marginBottom: '2rem',
          boxShadow: '0 4px 15px rgba(0,0,0,0.03)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.25rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
              <GraduationCap size={26} />
            </div>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: '900', color: '#0f172a' }}>
                Institutional Student Roster Overview
              </div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Real-time MongoDB count of registered students across institute departments
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase' }}>ENROLLED STUDENTS</div>
              <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#2563eb' }}>{stats.totalStudents || 0}</div>
            </div>

            <div style={{ width: '1px', height: '32px', background: '#e2e8f0' }} />

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase' }}>ATTEMPTED EXAMS</div>
              <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#f59e0b' }}>{stats.studentsAttempted || 0}</div>
            </div>

            <div style={{ width: '1px', height: '32px', background: '#e2e8f0' }} />

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase' }}>UNATTEMPTED</div>
              <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#64748b' }}>{stats.studentsPending || 0}</div>
            </div>
          </div>
        </div>

        {/* ── 4. Pending Approval / Security Alerts Alert Section ─────── */}
        {pendingApprovals.length > 0 && (
          <div style={{ background: '#fef2f2', border: '2px solid #fca5a5', borderRadius: '14px', padding: '1.25rem 1.5rem', marginBottom: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#991b1b', fontWeight: '800', fontSize: '0.95rem', marginBottom: '0.75rem' }}>
              <AlertTriangle size={20} color="#dc2626" /> Security Termination Action Required ({pendingApprovals.length} Candidates Awaiting Resume)
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {pendingApprovals.map(session => (
                <div key={session.attemptId} style={{ background: '#ffffff', border: '1px solid #fca5a5', borderRadius: '10px', padding: '0.85rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.875rem' }}>
                      Candidate: {session.studentName} ({session.studentIdCode || 'Candidate'})
                    </div>
                    <div style={{ fontSize: '0.775rem', color: '#dc2626', marginTop: '0.15rem' }}>
                      Reason: {session.terminationReason || 'Security policy violation detected.'}
                    </div>
                  </div>

                  <button
                    onClick={() => handleApproveAndResume(session)}
                    disabled={resumingId === session.attemptId}
                    className="btn btn-primary"
                    style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', fontSize: '0.8rem', padding: '0.45rem 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <RotateCcw size={14} /> Authorize & Unblock Candidate Screen
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 5. Authored Examinations Table & Control Center ─────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.5rem', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                Authored Proctored Examinations
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                All scheduled, active live, and completed proctored tests created under your faculty account.
              </p>
            </div>

            {/* Status Tabs & Search */}
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search examination title…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: '2.1rem', fontSize: '0.825rem', width: '220px' }}
                />
                <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)' }} />
              </div>

              <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '0.2rem', border: '1px solid #cbd5e1' }}>
                {['ALL', 'LIVE', 'SCHEDULED', 'COMPLETED'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setSelectedStatusTab(tab)}
                    style={{
                      background: selectedStatusTab === tab ? '#ffffff' : 'transparent',
                      color: selectedStatusTab === tab ? 'var(--primary)' : '#64748b',
                      border: 'none',
                      padding: '0.3rem 0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      boxShadow: selectedStatusTab === tab ? '0 2px 6px rgba(0,0,0,0.06)' : 'none'
                    }}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #cbd5e1', color: '#475569', fontWeight: '700' }}>
                  <th style={{ padding: '0.85rem 1rem' }}>Exam Title</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Subject & Course</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Schedule Window</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Duration</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Total Marks</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                      Loading examination management list…
                    </td>
                  </tr>
                ) : filteredTests.length > 0 ? (
                  filteredTests.map((test) => {
                    const startStr = new Date(test.startDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
                    return (
                      <tr key={test._id} style={{ borderBottom: '1px solid #e2e8f0', transition: 'background 0.15s ease' }}>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#0f172a' }}>
                          <div>{test.testName}</div>
                          <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '500' }}>Code: {test.code || test.accessCode || 'N/A'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#334155' }}>
                          <div>{test.subject}</div>
                          <div style={{ fontSize: '0.725rem', color: '#64748b' }}>{test.course || 'All Batches'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                          {startStr}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                          {test.durationMinutes || 60} mins
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: '800', color: '#0f172a' }}>
                          {test.totalMarks || 100} Marks
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          {getStatusBadge(test.status)}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => navigate('/faculty/proctoring')}
                              className="btn btn-outline"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                              title="Monitor Live Proctoring"
                            >
                              <Video size={13} color="var(--primary)" /> Monitor
                            </button>
                            <button
                              onClick={() => handleDeleteTest(test._id)}
                              className="btn btn-outline"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fca5a5', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                              title="Delete Exam"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} style={{ padding: '3.5rem 2rem', textAlign: 'center', color: '#94a3b8' }}>
                      <FileText size={36} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
                      <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#475569' }}>No Authored Examinations Found</div>
                      <p style={{ fontSize: '0.825rem', margin: '0.25rem 0 0 0' }}>Click "Create Proctored Exam" to launch a new proctored exam session.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
};

export default FacultyDashboard;
