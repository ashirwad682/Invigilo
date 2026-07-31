import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { CheckCircle, Clock, Eye, Send, Award, FileText, XCircle, AlertCircle } from 'lucide-react';

const FacultyResultReview = () => {
  const [results, setResults] = useState([]);
  const [selectedResult, setSelectedResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewNote, setReviewNote] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [editableAnswers, setEditableAnswers] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    try {
      setLoading(true);
      const res = await API.get('/results/all');
      setResults(res.data.results || []);
    } catch (err) {
      console.error('[Fetch Results Error]', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDetails = async (resultId) => {
    try {
      const res = await API.get(`/results/${resultId}`);
      const r = res.data.result;
      setSelectedResult(r);
      setReviewNote(r?.facultyReviewNote || '');
      setEditableAnswers(r?.answerDetails ? r.answerDetails.map(a => ({ ...a })) : []);
      setMessage('');
    } catch (err) {
      alert('Failed to load result details');
    }
  };

  const handleMarkChange = (index, newMarks) => {
    setEditableAnswers(prev => {
      const copy = [...prev];
      const marksNum = Number(newMarks) || 0;
      copy[index].marksObtained = marksNum;
      copy[index].answerStatus = marksNum > 0 ? 'CORRECT' : 'INCORRECT';
      return copy;
    });
  };

  const confirmAndPublish = async () => {
    if (!selectedResult) return;
    try {
      setPublishing(true);
      setShowConfirmModal(false);
      const res = await API.post(`/results/${selectedResult._id}/publish`, {
        facultyReviewNote: reviewNote,
        updatedAnswers: editableAnswers
      });

      setMessage('Result Published Successfully! Student can now view their result on their portal.');
      setSelectedResult(res.data.result);
      fetchResults();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish result');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="page-body">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: '800' }}>Evaluation & Result Publishing Center</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Review student answers, proctoring violations, adjust marks, and publish final results to candidates.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <a href="/api/faculty/results/export" download className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
            Export CSV Report
          </a>
          <button onClick={() => navigate('/faculty/dashboard')} className="btn btn-secondary">
            Return to Dashboard
          </button>
        </div>
      </div>

      {message && (
        <div style={{ background: '#dcfce7', color: '#15803d', padding: '1rem 1.25rem', borderRadius: '10px', marginBottom: '1.5rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #bbf7d0' }}>
          <CheckCircle size={20} /> {message}
        </div>
      )}

      {/* Main Grid: Submissions Table + Answer Review Panel */}
      <div style={{ display: 'grid', gridTemplateColumns: selectedResult ? '1fr 1.4fr' : '1fr', gap: '1.5rem' }}>

        {/* Results List */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '1.25rem' }}>Student Exam Submissions</h3>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>Loading submissions...</div>
          ) : results.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No exam submissions found yet.</div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Exam & Attempt</th>
                    <th>Score / Grade</th>
                    <th>Result Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => {
                    const isSelected = selectedResult && selectedResult._id === r._id;
                    const isPublished = r.status === 'RESULT_PUBLISHED' || r.published;
                    return (
                      <tr key={r._id} style={{ background: isSelected ? 'rgba(59, 130, 246, 0.05)' : 'transparent' }}>
                        <td>
                          <div style={{ fontWeight: '700', color: 'var(--text-main)' }}>{r.studentName || r.studentId?.name || 'Candidate'}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{r.studentEmail || r.studentId?.email}</div>
                          <code style={{ fontSize: '0.7rem', color: '#6366f1' }}>{r.studentId?.studentIdStr}</code>
                        </td>
                        <td>
                          <div style={{ fontWeight: '700' }}>{r.testName || r.testId?.testName}</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Attempt: {r.attemptId}</div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Submitted: {new Date(r.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                        </td>
                        <td>
                          <span style={{ fontWeight: '800' }}>{r.marksObtained ?? r.score} / {r.totalMarks}</span>
                          <span style={{ fontSize: '0.75rem', color: r.passed ? '#16a34a' : '#dc2626', display: 'block', fontWeight: '700' }}>
                            {r.percentage}% ({r.grade || 'N/A'})
                          </span>
                        </td>
                        <td>
                          {isPublished ? (
                            <span className="badge badge-active" style={{ background: '#dcfce7', color: '#16a34a', fontWeight: '800' }}>
                              ✓ RESULT_PUBLISHED
                            </span>
                          ) : (
                            <span className="badge badge-scheduled" style={{ background: '#fef3c7', color: '#d97706', fontWeight: '800' }}>
                              ⏳ RESULT_PENDING_REVIEW
                            </span>
                          )}
                        </td>
                        <td>
                          <button
                            onClick={() => handleOpenDetails(r._id)}
                            className="btn btn-secondary"
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                          >
                            <Eye size={14} /> Review & Grade
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Result Evaluation Detail */}
        {selectedResult && (
          <div className="glass-panel" style={{ padding: '1.75rem', borderLeft: '4px solid var(--primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', pb: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: '800', margin: 0, color: '#0f172a' }}>
                  Answer-by-Answer Evaluation & Proctoring Review
                </h2>
                <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.25rem' }}>
                  Candidate: <strong>{selectedResult.studentName || selectedResult.studentId?.name}</strong> | Email: <strong>{selectedResult.studentEmail || selectedResult.studentId?.email}</strong>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#6366f1', marginTop: '0.15rem' }}>
                  Exam: <strong>{selectedResult.testName || selectedResult.testId?.testName}</strong> | Attempt: <code>{selectedResult.attemptId}</code>
                </div>
              </div>

              {(selectedResult.status === 'RESULT_PUBLISHED' || selectedResult.published) ? (
                <div style={{ background: '#dcfce7', color: '#15803d', padding: '0.4rem 0.85rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <CheckCircle size={15} /> RESULT_PUBLISHED
                </div>
              ) : (
                <div style={{ background: '#fef3c7', color: '#b45309', padding: '0.4rem 0.85rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Clock size={15} /> RESULT_PENDING_REVIEW
                </div>
              )}
            </div>

            {/* Score & Evaluation Counters Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem', background: '#f8fafc', padding: '0.85rem', borderRadius: '10px', marginBottom: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>TOTAL MARKS</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--primary)' }}>{selectedResult.marksObtained ?? selectedResult.score} / {selectedResult.totalMarks}</span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>PERCENTAGE / GRADE</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: selectedResult.passed ? '#16a34a' : '#dc2626' }}>
                  {selectedResult.percentage}% ({selectedResult.grade || 'N/A'})
                </span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>ATTEMPTED / TOTAL</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a' }}>{selectedResult.attemptedQuestions ?? (selectedResult.answerDetails?.filter(a => a.studentAnswer !== '(Not Answered)').length)} / {selectedResult.totalQuestions || selectedResult.answerDetails?.length}</span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>CORRECT</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: '#16a34a' }}>{selectedResult.correctAnswers ?? selectedResult.correctCount} Qs</span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', fontWeight: '700' }}>INCORRECT / UNANSWERED</span>
                <span style={{ fontSize: '1.1rem', fontWeight: '800', color: '#dc2626' }}>
                  {(selectedResult.incorrectAnswers ?? selectedResult.wrongCount ?? 0) + (selectedResult.unansweredQuestions ?? selectedResult.unansweredCount ?? 0)} Qs
                </span>
              </div>
            </div>

            {/* Proctoring Violations Banner */}
            {selectedResult.violationCount > 0 && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#991b1b', fontSize: '0.85rem' }}>
                <AlertCircle size={18} color="#dc2626" />
                <div>
                  <strong>Proctoring Audit:</strong> Recorded {selectedResult.violationCount} security violation(s) during exam.
                  {selectedResult.terminationReason && <span> Reason: <em>{selectedResult.terminationReason}</em></span>}
                </div>
              </div>
            )}

            {/* Answers Breakdown */}
            <h4 style={{ fontSize: '0.95rem', fontWeight: '700', marginBottom: '0.85rem' }}>Question-by-Question Submitted Answers (MongoDB Records)</h4>
            <div style={{ maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingRight: '0.5rem', marginBottom: '1.5rem' }}>
              {editableAnswers && editableAnswers.length > 0 ? (
                editableAnswers.map((ans, index) => {
                  const isCorr = ans.answerStatus === 'CORRECT' || ans.isCorrect;
                  const isUnans = ans.answerStatus === 'UNANSWERED' || ans.studentAnswer === '(Not Answered)';
                  return (
                    <div key={index} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', background: isCorr ? '#f0fdf4' : isUnans ? '#f8fafc' : '#fef2f2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                        <span style={{ fontWeight: '700', fontSize: '0.85rem', color: '#0f172a' }}>
                          Q{index + 1}. {ans.questionText}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {selectedResult.status !== 'RESULT_PUBLISHED' && !selectedResult.published ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <span style={{ fontSize: '0.725rem', color: '#64748b' }}>Marks:</span>
                              <input
                                type="number"
                                step="0.5"
                                style={{ width: '60px', padding: '0.2rem 0.4rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                                value={ans.marksObtained ?? ans.marksAwarded ?? 0}
                                onChange={(e) => handleMarkChange(index, e.target.value)}
                              />
                              <span style={{ fontSize: '0.725rem', color: '#64748b' }}>/ {ans.questionMarks || ans.maxMarks || 2}</span>
                            </div>
                          ) : (
                            <span className={`badge ${isCorr ? 'badge-active' : 'badge-terminated'}`} style={{ fontSize: '0.7rem' }}>
                              {ans.marksObtained ?? ans.marksAwarded} / {ans.questionMarks || ans.maxMarks || 2} Marks
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem', background: '#ffffff', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <div>
                          <strong style={{ color: '#64748b', display: 'block', marginBottom: '0.15rem' }}>Student's Submitted Answer:</strong>
                          <span style={{ color: isCorr ? '#16a34a' : isUnans ? '#64748b' : '#dc2626', fontWeight: '700' }}>
                            {ans.studentAnswer || '(Not Answered)'}
                          </span>
                        </div>
                        <div>
                          <strong style={{ color: '#64748b', display: 'block', marginBottom: '0.15rem' }}>Correct Answer Key:</strong>
                          <span style={{ color: '#0284c7', fontWeight: '700' }}>
                            {ans.correctAnswer}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ fontSize: '0.85rem', color: '#64748b', textAlign: 'center', padding: '1rem' }}>No individual answer breakdown recorded.</div>
              )}
            </div>

            {/* Faculty Review Note */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                Faculty Remarks / Remarks to Candidate
              </label>
              <textarea
                className="form-input"
                rows="2"
                placeholder="Enter feedback or validation notes for candidate..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                style={{ width: '100%', fontSize: '0.85rem' }}
                disabled={selectedResult.status === 'RESULT_PUBLISHED' || selectedResult.published}
              />
            </div>

            {/* Publish Action Button */}
            {selectedResult.status !== 'RESULT_PUBLISHED' && !selectedResult.published ? (
              <button
                onClick={() => setShowConfirmModal(true)}
                disabled={publishing}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '0.75rem', fontWeight: '800', background: '#16a34a', borderColor: '#16a34a' }}
              >
                <Send size={18} /> {publishing ? 'Publishing Result...' : 'Publish Result'}
              </button>
            ) : (
              <div style={{ padding: '0.85rem', background: '#f0fdf4', color: '#16a34a', borderRadius: '8px', border: '1px solid #bbf7d0', fontSize: '0.85rem' }}>
                <div style={{ fontWeight: '800', marginBottom: '0.2rem' }}>✓ RESULT_PUBLISHED</div>
                <div style={{ fontSize: '0.78rem', color: '#15803d' }}>
                  Published By: <strong>{selectedResult.publishedBy || 'Faculty'}</strong> on {new Date(selectedResult.publishedAt).toLocaleDateString()} {selectedResult.publishedTime}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', padding: '2rem', maxWidth: '480px', width: '90%', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ width: 50, height: 50, borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem auto' }}>
              <Award size={28} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.75rem' }}>
              Confirm Result Publication
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.5, marginBottom: '1.5rem', background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              Are you sure you want to publish this result? Once published, the student will be able to view the result.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                onClick={() => setShowConfirmModal(false)}
                className="btn btn-secondary"
                style={{ padding: '0.65rem 1.25rem', fontWeight: '700' }}
              >
                Cancel
              </button>
              <button
                onClick={confirmAndPublish}
                disabled={publishing}
                className="btn btn-primary"
                style={{ padding: '0.65rem 1.5rem', fontWeight: '800', background: '#16a34a', borderColor: '#16a34a' }}
              >
                {publishing ? 'Publishing...' : 'Yes, Publish Result'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FacultyResultReview;
