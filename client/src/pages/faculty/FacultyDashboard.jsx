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

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [editFormData, setEditFormData] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const formatDateForInput = (d) => {
    if (!d) return '';
    const date = new Date(d);
    if (isNaN(date.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const handleOpenEditModal = (test) => {
    setEditingTest(test);
    setEditFormData({
      _id: test._id,
      testName: test.testName || '',
      subject: test.subject || '',
      course: test.course || 'B.Tech CSE',
      department: test.department || 'Computer Science',
      durationMinutes: test.durationMinutes || 60,
      totalMarks: test.totalMarks || 100,
      passingPercentage: test.passingPercentage || 40,
      startDate: formatDateForInput(test.startDate),
      endDate: formatDateForInput(test.endDate),
      accessCode: test.accessCode || test.code || '',
      description: test.description || '',
      securityConfig: {
        cameraRequired: test.securityConfig?.cameraRequired ?? true,
        micRequired: test.securityConfig?.micRequired ?? true,
        fullScreenRequired: test.securityConfig?.fullScreenRequired ?? true,
        screenShareRequired: test.securityConfig?.screenShareRequired ?? true,
        tabSwitchDetection: test.securityConfig?.tabSwitchDetection ?? true,
        maxViolationsBeforeTermination: test.securityConfig?.maxViolationsBeforeTermination || 3
      }
    });
    setIsEditModalOpen(true);
  };

  const handleSaveTestEdit = async (e) => {
    e.preventDefault();
    if (!editFormData.testName.trim()) {
      alert('Please enter an Examination Title.');
      return;
    }
    setSavingEdit(true);
    try {
      const payload = {
        testName: editFormData.testName,
        subject: editFormData.subject,
        course: editFormData.course,
        department: editFormData.department,
        durationMinutes: Number(editFormData.durationMinutes),
        totalMarks: Number(editFormData.totalMarks),
        passingPercentage: Number(editFormData.passingPercentage),
        startDate: editFormData.startDate ? new Date(editFormData.startDate).toISOString() : new Date().toISOString(),
        endDate: editFormData.endDate ? new Date(editFormData.endDate).toISOString() : new Date(Date.now() + 86400000).toISOString(),
        accessCode: editFormData.accessCode,
        code: editFormData.accessCode,
        description: editFormData.description,
        securityConfig: editFormData.securityConfig
      };

      await API.put(`/faculty/tests/${editFormData._id}`, payload);
      alert('✨ Examination details updated successfully!');
      setIsEditModalOpen(false);
      fetchDashboardData();
    } catch (err) {
      console.error('[Save Test Edit Error]', err);
      alert(err.response?.data?.message || 'Failed to update test');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTest = async (testItem) => {
    const testId = typeof testItem === 'object' ? testItem._id : testItem;
    const title = typeof testItem === 'object' ? testItem.testName : 'this examination';
    
    if (!window.confirm(`Are you sure you want to delete "${title}"? This will permanently remove the exam and all student attempt records.`)) return;
    try {
      setTests(prev => prev.filter(t => t._id !== testId));
      await API.delete(`/faculty/tests/${testId}`);
      alert(`Examination "${title}" deleted successfully.`);
      fetchDashboardData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete test');
      fetchDashboardData();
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
                              onClick={() => handleOpenEditModal(test)}
                              className="btn btn-outline"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', color: '#4f46e5', borderColor: '#c7d2fe', background: '#f5f3ff', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                              title="Edit Exam Settings"
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteTest(test)}
                              className="btn btn-outline"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fca5a5', background: '#fef2f2', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                              title="Delete Exam"
                            >
                              <Trash2 size={13} /> Delete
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

      {/* ── EDIT EXAMINATION MODAL ────────────────────────────────────── */}
      {isEditModalOpen && editFormData && (
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          title={`✏️ Edit Examination — ${editFormData.testName || 'Test Details'}`}
        >
          <form onSubmit={handleSaveTestEdit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '0.5rem 0' }}>
            
            {/* Basic Details */}
            <div style={{ background: '#f8fafc', padding: '1.2rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                📝 Basic Exam Information
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Exam Title *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.testName}
                    onChange={e => setEditFormData({ ...editFormData, testName: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Subject / Module</label>
                  <input
                    type="text"
                    value={editFormData.subject}
                    onChange={e => setEditFormData({ ...editFormData, subject: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Course / Program</label>
                  <input
                    type="text"
                    value={editFormData.course}
                    onChange={e => setEditFormData({ ...editFormData, course: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Access Code</label>
                  <input
                    type="text"
                    value={editFormData.accessCode}
                    onChange={e => setEditFormData({ ...editFormData, accessCode: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontFamily: 'monospace', fontWeight: '700' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Department</label>
                  <input
                    type="text"
                    value={editFormData.department}
                    onChange={e => setEditFormData({ ...editFormData, department: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>
              </div>
            </div>

            {/* Timing & Scoring */}
            <div style={{ background: '#f8fafc', padding: '1.2rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                ⏱ Timing & Scoring Parameters
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Duration (Mins)</label>
                  <input
                    type="number"
                    min="1"
                    value={editFormData.durationMinutes}
                    onChange={e => setEditFormData({ ...editFormData, durationMinutes: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Total Marks</label>
                  <input
                    type="number"
                    min="1"
                    value={editFormData.totalMarks}
                    onChange={e => setEditFormData({ ...editFormData, totalMarks: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Passing %</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={editFormData.passingPercentage}
                    onChange={e => setEditFormData({ ...editFormData, passingPercentage: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>

                <div style={{ gridColumn: 'span 3', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Start Window</label>
                    <input
                      type="datetime-local"
                      value={editFormData.startDate}
                      onChange={e => setEditFormData({ ...editFormData, startDate: e.target.value })}
                      style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.25rem' }}>End Window</label>
                    <input
                      type="datetime-local"
                      value={editFormData.endDate}
                      onChange={e => setEditFormData({ ...editFormData, endDate: e.target.value })}
                      style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Security Switches */}
            <div style={{ background: '#f8fafc', padding: '1.2rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                🛡️ AI Proctoring & Security Rules
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                {[
                  { key: 'cameraRequired', label: 'Webcam Feed Monitoring' },
                  { key: 'micRequired', label: 'Audio & Microphone Feed' },
                  { key: 'screenShareRequired', label: 'Entire Screen Share Lock' },
                  { key: 'fullScreenRequired', label: 'Strict Fullscreen Enforcement' },
                  { key: 'tabSwitchDetection', label: 'Tab Switch & Focus Detection' }
                ].map(sec => (
                  <label key={sec.key} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.825rem', fontWeight: '600', color: '#334155', cursor: 'pointer', background: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <input
                      type="checkbox"
                      checked={!!editFormData.securityConfig?.[sec.key]}
                      onChange={e => setEditFormData({
                        ...editFormData,
                        securityConfig: { ...editFormData.securityConfig, [sec.key]: e.target.checked }
                      })}
                      style={{ accentColor: '#6366f1', width: 17, height: 17, cursor: 'pointer' }}
                    />
                    {sec.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Footer Buttons */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="btn btn-secondary"
                style={{ padding: '0.65rem 1.3rem', fontSize: '0.85rem', fontWeight: '700' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="btn btn-primary"
                style={{ padding: '0.65rem 1.6rem', fontSize: '0.85rem', fontWeight: '800', background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}
              >
                {savingEdit ? 'Saving Changes…' : '💾 Save Examination Changes'}
              </button>
            </div>

          </form>
        </Modal>
      )}
    </div>
  );
};

export default FacultyDashboard;
