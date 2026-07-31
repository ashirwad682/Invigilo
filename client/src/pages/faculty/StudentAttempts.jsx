import React, { useState, useEffect } from 'react';
import API from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import {
  Users,
  Search,
  Filter,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Clock,
  Eye,
  FileText,
  Save,
  Award,
  Film,
  RefreshCw,
  Edit3
} from 'lucide-react';

const StudentAttempts = () => {
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [examOptions, setExamOptions] = useState([]);

  // Filters
  const [selectedExamId, setSelectedExamId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [studentNameSearch, setStudentNameSearch] = useState('');

  // Modal State
  const [selectedAttemptId, setSelectedAttemptId] = useState(null);
  const [attemptDetail, setAttemptDetail] = useState(null);
  const [violations, setViolations] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

  // Manual Evaluation State
  const [evaluations, setEvaluations] = useState({});
  const [facultyRemarks, setFacultyRemarks] = useState('');
  const [savingEvaluation, setSavingEvaluation] = useState(false);

  useEffect(() => {
    fetchExams();
    fetchAttempts();
  }, []);

  const fetchExams = async () => {
    try {
      const res = await API.get('/faculty/tests');
      setExamOptions(res.data.tests || []);
    } catch (err) {
      console.error('[Fetch Exams Error]', err);
    }
  };

  const fetchAttempts = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedExamId) params.testId = selectedExamId;
      if (statusFilter !== 'All') params.status = statusFilter;
      if (studentNameSearch) params.studentName = studentNameSearch;

      const res = await API.get('/faculty/attempts', { params });
      setAttempts(res.data.attempts || []);
    } catch (err) {
      console.error('[Fetch Attempts Error]', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDetailModal = async (attemptId) => {
    setSelectedAttemptId(attemptId);
    setModalLoading(true);
    try {
      const res = await API.get(`/faculty/attempts/${attemptId}`);
      setAttemptDetail(res.data.attempt);
      setViolations(res.data.violations || []);
      setFacultyRemarks(res.data.attempt?.terminationReason || res.data.result?.remarks || '');

      // Initialize evaluations state for each question
      const initEval = {};
      (res.data.attempt?.questions || []).forEach(q => {
        initEval[q.attemptQuestionId] = q.marks || 0;
      });
      setEvaluations(initEval);
    } catch (err) {
      console.error('[Fetch Attempt Detail Error]', err);
      alert('Failed to load attempt details.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleCloseModal = () => {
    setSelectedAttemptId(null);
    setAttemptDetail(null);
    setViolations([]);
  };

  const handleMarkChange = (attemptQuestionId, value) => {
    setEvaluations(prev => ({
      ...prev,
      [attemptQuestionId]: Number(value)
    }));
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    if (!selectedAttemptId) return;
    setSavingEvaluation(true);

    try {
      const payloadEvaluations = Object.keys(evaluations).map(aqId => ({
        attemptQuestionId: aqId,
        awardedMarks: evaluations[aqId]
      }));

      await API.patch(`/faculty/attempts/${selectedAttemptId}/evaluate`, {
        evaluations: payloadEvaluations,
        facultyRemarks
      });

      alert('Success! Candidate attempt scores and faculty remarks saved.');
      fetchAttempts();
      handleCloseModal();
    } catch (err) {
      console.error('[Save Evaluation Error]', err);
      alert('Failed to save evaluation.');
    } finally {
      setSavingEvaluation(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'SUBMITTED':
      case 'AUTO_SUBMITTED':
        return <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>✓ Submitted</span>;
      case 'TERMINATED':
        return <span style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>⛔ Terminated</span>;
      case 'IN_PROGRESS':
        return <span style={{ background: '#e0e7ff', color: '#4338ca', border: '1px solid #c7d2fe', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>● In Progress</span>;
      default:
        return <span style={{ background: '#f1f5f9', color: '#475569', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>{status}</span>;
    }
  };

  const totalAttemptsCount = attempts.length;
  const submittedCount = attempts.filter(a => a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED').length;
  const terminatedCount = attempts.filter(a => a.status === 'TERMINATED').length;
  const inProgressCount = attempts.filter(a => a.status === 'IN_PROGRESS').length;

  return (
    <div className="page-body" style={{ background: '#f8fafc', padding: '2rem 3rem', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        
        {/* Header Title */}
        <div style={{ marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Users color="var(--primary)" size={28} /> Candidate Exam Attempts & Evaluation
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
              Review candidate answer sheets, adjust subjective question scores, audit proctoring events, and issue faculty evaluation remarks.
            </p>
          </div>
          <button onClick={fetchAttempts} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
            <RefreshCw size={15} /> Refresh Attempts
          </button>
        </div>

        {/* ── 1. Top Stat Cards ───────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '1.75rem' }}>
          <StatCard title="Total Attempts" value={totalAttemptsCount} icon={FileText} color="#6366f1" />
          <StatCard title="Submitted Attempts" value={submittedCount} icon={CheckCircle} color="#10b981" />
          <StatCard title="Terminated Attempts" value={terminatedCount} icon={XCircle} color="#ef4444" />
          <StatCard title="In-Progress Active Sessions" value={inProgressCount} icon={Clock} color="#f59e0b" />
        </div>

        {/* ── 2. Filter Bar ────────────────────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem 1.5rem', marginBottom: '1.75rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', flex: 1 }}>
            {/* Student Search */}
            <div style={{ position: 'relative', minWidth: '220px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Search student by name or email…"
                value={studentNameSearch}
                onChange={(e) => setStudentNameSearch(e.target.value)}
                style={{ paddingLeft: '2.1rem', fontSize: '0.85rem' }}
              />
              <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)' }} />
            </div>

            {/* Exam Select */}
            <select className="form-select" value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} style={{ width: '220px', fontSize: '0.85rem' }}>
              <option value="">All Examinations</option>
              {examOptions.map(ex => (
                <option key={ex._id} value={ex._id}>{ex.testName} ({ex.subject})</option>
              ))}
            </select>

            {/* Status Select */}
            <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: '180px', fontSize: '0.85rem' }}>
              <option value="All">All Statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="AUTO_SUBMITTED">Auto Submitted</option>
              <option value="TERMINATED">Terminated</option>
              <option value="IN_PROGRESS">In Progress</option>
            </select>
          </div>

          <button onClick={fetchAttempts} className="btn btn-primary" style={{ fontSize: '0.825rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={14} /> Apply Filter
          </button>
        </div>

        {/* ── 3. Candidate Attempts Table ─────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#475569', fontWeight: '700' }}>
                <th style={{ padding: '0.9rem 1.25rem' }}>Candidate</th>
                <th style={{ padding: '0.9rem 1rem' }}>Exam Title</th>
                <th style={{ padding: '0.9rem 1rem' }}>Start Time</th>
                <th style={{ padding: '0.9rem 1rem' }}>Submission Time</th>
                <th style={{ padding: '0.9rem 1rem' }}>Score / Total</th>
                <th style={{ padding: '0.9rem 1rem' }}>Attempt Status</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                    Loading candidate exam attempts…
                  </td>
                </tr>
              ) : attempts.length > 0 ? (
                attempts.map((att) => {
                  const startStr = new Date(att.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
                  const subStr = att.submittedAt ? new Date(att.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A';
                  const totalMarks = att.testId?.totalMarks || att.totalMarks || 100;

                  return (
                    <tr key={att._id} style={{ borderBottom: '1px solid #e2e8f0', transition: 'background 0.2s ease' }}>
                      <td style={{ padding: '0.9rem 1.25rem', fontWeight: '700', color: '#0f172a' }}>
                        <div>{att.studentId?.name || 'Candidate'}</div>
                        <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '500' }}>{att.studentId?.email || att.studentId?.studentIdStr || ''}</div>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#334155', fontWeight: '600' }}>
                        {att.testId?.testName || 'Proctored Examination'}
                        <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '400' }}>{att.testId?.subject || ''}</div>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>
                        {startStr}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>
                        {subStr}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', fontWeight: '800', color: '#0f172a' }}>
                        {att.score} / {totalMarks}
                      </td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        {getStatusBadge(att.status)}
                      </td>
                      <td style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>
                        <button
                          onClick={() => handleOpenDetailModal(att.attemptId)}
                          className="btn btn-primary"
                          style={{ padding: '0.4rem 0.85rem', fontSize: '0.775rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                        >
                          <Eye size={13} /> View & Grade Sheet
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ padding: '4rem 2rem', textAlign: 'center', color: '#94a3b8' }}>
                    <Users size={40} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
                    <div style={{ fontSize: '1rem', fontWeight: '700', color: '#475569' }}>No Candidate Attempts Found</div>
                    <p style={{ fontSize: '0.825rem', margin: '0.25rem 0 0 0' }}>Candidate exam submissions will appear here automatically.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* ── 4. Candidate Attempt Review & Grading Modal ──────────────── */}
      <Modal isOpen={!!selectedAttemptId} onClose={handleCloseModal} title={`Candidate Answer Sheet & Evaluation — ${attemptDetail?.studentId?.name || ''}`}>
        {modalLoading || !attemptDetail ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
            Loading attempt answer sheet & violation logs…
          </div>
        ) : (
          <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
            
            {/* Header Metadata */}
            <div style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.825rem', color: '#334155' }}>
              <div><strong>Candidate:</strong> {attemptDetail.studentId?.name} ({attemptDetail.studentId?.studentIdStr || 'N/A'})</div>
              <div><strong>Exam:</strong> {attemptDetail.testId?.testName} ({attemptDetail.testId?.subject})</div>
              <div><strong>Started:</strong> {new Date(attemptDetail.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
              <div><strong>Score:</strong> <span style={{ color: 'var(--primary)', fontWeight: '800', fontSize: '0.95rem' }}>{attemptDetail.score} / {attemptDetail.totalMarks || 100}</span></div>
            </div>

            {/* Answer Sheet Questions & Awarded Marks Inputs */}
            <div style={{ marginBottom: '1.5rem' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileText size={16} color="var(--primary)" /> Answer Sheet & Manual Marks Allocation
              </h4>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {(attemptDetail.questions || []).map((q, idx) => (
                  <div key={q.attemptQuestionId || idx} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                      <div style={{ fontSize: '0.875rem', fontWeight: '700', color: '#0f172a', maxWidth: '80%' }}>
                        Q{idx + 1}. {q.questionText}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>Marks Awarded:</span>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={q.marks || 10}
                          value={evaluations[q.attemptQuestionId] !== undefined ? evaluations[q.attemptQuestionId] : (q.marks || 0)}
                          onChange={(e) => handleMarkChange(q.attemptQuestionId, e.target.value)}
                          style={{ width: '65px', padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', fontWeight: '800', textAlign: 'center' }}
                        />
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>/ {q.marks || 2}</span>
                      </div>
                    </div>

                    {/* Options / Student Answer Display */}
                    {q.options && q.options.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                        {q.options.map(opt => {
                          const isSelected = q.selectedOptionId === opt.optionId;
                          return (
                            <div
                              key={opt.optionId}
                              style={{
                                padding: '0.55rem 0.85rem',
                                borderRadius: '8px',
                                border: isSelected ? '2px solid var(--primary)' : '1px solid #e2e8f0',
                                background: isSelected ? '#eef2ff' : '#f8fafc',
                                fontSize: '0.8rem',
                                color: isSelected ? '#4338ca' : '#475569',
                                fontWeight: isSelected ? '700' : '400'
                              }}
                            >
                              {opt.text} {isSelected && ' (Candidate Selected)'}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem', fontSize: '0.8rem', color: '#334155' }}>
                        <strong>Candidate Text Answer:</strong>
                        <div style={{ marginTop: '0.35rem', whiteSpace: 'pre-wrap', color: '#0f172a' }}>
                          {q.textAnswer || q.selectedAnswer || 'No response provided.'}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Proctoring Violation Log */}
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1.25rem', marginBottom: '1.5rem' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertTriangle size={16} color="#f59e0b" /> Security Violation History ({violations.length} Events)
              </h4>

              {violations.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {violations.map((v, i) => (
                    <div key={i} style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: '8px', padding: '0.5rem 0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: '#92400e' }}>
                      <div>
                        <strong>{v.eventType}</strong> — {v.description}
                      </div>
                      <span style={{ fontSize: '0.725rem', opacity: 0.8 }}>
                        {new Date(v.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.8rem', color: '#15803d', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', padding: '0.75rem' }}>
                  ✓ Clean Session: No security policy violations recorded for this candidate attempt.
                </div>
              )}
            </div>

            {/* Faculty Review Remarks & Save Button */}
            <form onSubmit={handleSaveEvaluation} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '1.25rem' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.75rem 0' }}>
                Official Faculty Evaluation Remarks & Final Decision
              </h4>

              <div style={{ marginBottom: '1rem' }}>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Enter official evaluation remarks, remarks on subjective answers, or security findings…"
                  value={facultyRemarks}
                  onChange={(e) => setFacultyRemarks(e.target.value)}
                  style={{ fontSize: '0.825rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={handleCloseModal} className="btn btn-outline" style={{ fontSize: '0.825rem' }}>Cancel</button>
                <button type="submit" disabled={savingEvaluation} className="btn btn-primary" style={{ fontSize: '0.825rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Save size={14} /> {savingEvaluation ? 'Saving Evaluation…' : 'Save Grade & Update Result'}
                </button>
              </div>
            </form>

          </div>
        )}
      </Modal>

    </div>
  );
};

export default StudentAttempts;
