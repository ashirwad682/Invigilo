import React, { useState, useEffect } from 'react';
import API from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import {
  Award,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  CheckSquare,
  RefreshCw,
  FileCheck,
  Edit3,
  Eye,
  ShieldCheck,
  Save,
  Send
} from 'lucide-react';

const CertificateApprovals = () => {
  const [certificates, setCertificates] = useState([]);
  const [issuedCount, setIssuedCount] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [processingId, setProcessingId] = useState(null);

  // Correction & Review Modal State
  const [selectedCert, setSelectedCert] = useState(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    studentName: '',
    testTitle: '',
    percentage: 0,
    instituteName: 'Global Institute of Technology'
  });
  const [savingCorrection, setSavingCorrection] = useState(false);

  useEffect(() => {
    fetchCertificates();
  }, []);

  const fetchCertificates = async () => {
    setLoading(true);
    try {
      const [pendingRes, resultsRes] = await Promise.all([
        API.get('/certificates/pending').catch(() => ({ data: { certificates: [] } })),
        API.get('/results/all').catch(() => ({ data: { results: [] } }))
      ]);

      const pendingList = pendingRes.data.certificates || [];
      const allResults = resultsRes.data.results || [];
      const passedResults = allResults.filter(r => r.passed);

      setCertificates(pendingList);
      setIssuedCount(passedResults.length);
      setVerifiedCount(allResults.length);
    } catch (err) {
      console.error('[Fetch Certificates Error]', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenReviewModal = (cert) => {
    setSelectedCert(cert);
    setEditForm({
      studentName: cert.studentName || cert.studentId?.name || '',
      testTitle: cert.testTitle || cert.examName || cert.testId?.testName || 'Certification Exam',
      percentage: cert.percentage || cert.score || 0,
      instituteName: cert.instituteName || 'Global Institute of Technology'
    });
    setIsReviewModalOpen(true);
  };

  const handleSaveCorrections = async () => {
    if (!selectedCert) return;
    setSavingCorrection(true);
    try {
      await API.put(`/certificates/${selectedCert._id}`, editForm);
      alert('✓ Certificate corrections saved successfully!');
      fetchCertificates();
    } catch (err) {
      console.error('[Save Correction Error]', err);
      alert('Failed to save certificate corrections.');
    } finally {
      setSavingCorrection(false);
    }
  };

  const handleApproveAndRelease = async () => {
    if (!selectedCert) return;
    setProcessingId(selectedCert._id);
    try {
      // First save corrections
      await API.put(`/certificates/${selectedCert._id}`, editForm).catch(() => null);

      // Approve and release certificate to student
      await API.post(`/certificates/${selectedCert._id}/approve`, {
        status: 'Issued',
        studentName: editForm.studentName,
        testTitle: editForm.testTitle
      });

      alert(`🎓 Certificate Approved & Released! Student ${editForm.studentName} can now access and download their credential.`);
      setIsReviewModalOpen(false);
      fetchCertificates();
    } catch (err) {
      console.error('[Approve Certificate Error]', err);
      alert('Failed to approve and release certificate.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleQuickApprove = async (certId) => {
    setProcessingId(certId);
    try {
      await API.post(`/certificates/${certId}/approve`, { status: 'Issued' });
      alert('Success! Certificate approved and released to student portal.');
      fetchCertificates();
    } catch (err) {
      console.error('[Approve Certificate Error]', err);
      alert('Failed to approve certificate.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (certId) => {
    const reason = prompt('Enter reason for certificate rejection:');
    if (!reason) return;
    setProcessingId(certId);
    try {
      await API.post(`/certificates/${certId}/reject`, { reason });
      alert('Certificate request rejected.');
      fetchCertificates();
    } catch (err) {
      console.error('[Reject Certificate Error]', err);
      alert('Failed to reject certificate.');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredCerts = certificates.filter(c => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (c.studentName || '').toLowerCase().includes(q) ||
      (c.testTitle || c.examName || c.testId?.testName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-body" style={{ background: '#f8fafc', padding: '2rem 3rem', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        
        {/* Header Title */}
        <div style={{ marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Award color="var(--primary)" size={28} /> Certificate Approvals & Correction Portal
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
              Review candidate credentials, make name/score corrections, and authorize digital certificate publishing to student accounts.
            </p>
          </div>
          <button onClick={fetchCertificates} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
            <RefreshCw size={15} /> Refresh Roster
          </button>
        </div>

        {/* ── Top Stat Cards ─────────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '1.75rem' }}>
          <StatCard title="Pending Approvals" value={certificates.length} icon={Clock} color="#f59e0b" />
          <StatCard title="Issued Certificates" value={issuedCount} icon={CheckCircle} color="#10b981" />
          <StatCard title="Total Completed Results" value={verifiedCount} icon={FileCheck} color="#6366f1" />
        </div>

        {/* ── Filter Bar ────────────────────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem 1.5rem', marginBottom: '1.75rem', display: 'flex', gap: '1rem', alignItems: 'center', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Search candidate name or exam title…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.1rem', fontSize: '0.85rem' }}
            />
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)' }} />
          </div>
        </div>

        {/* ── Certificates Table ────────────────────────────────────── */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#475569', fontWeight: '700' }}>
                <th style={{ padding: '0.9rem 1.25rem' }}>Candidate</th>
                <th style={{ padding: '0.9rem 1rem' }}>Exam Title</th>
                <th style={{ padding: '0.9rem 1rem' }}>Score %</th>
                <th style={{ padding: '0.9rem 1rem' }}>Verification Code</th>
                <th style={{ padding: '0.9rem 1rem' }}>Status</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                    Loading pending certificate approval requests…
                  </td>
                </tr>
              ) : filteredCerts.length > 0 ? (
                filteredCerts.map((cert) => (
                  <tr key={cert._id} style={{ borderBottom: '1px solid #e2e8f0', transition: 'background 0.2s ease' }}>
                    <td style={{ padding: '0.9rem 1.25rem', fontWeight: '700', color: '#0f172a' }}>
                      <div>{cert.studentName || cert.studentId?.name || 'Candidate'}</div>
                      <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: '500' }}>{cert.studentEmail || cert.studentId?.email || ''}</div>
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#334155', fontWeight: '600' }}>
                      {cert.testTitle || cert.examName || cert.testId?.testName || 'Certification Exam'}
                    </td>
                    <td style={{ padding: '0.9rem 1rem', fontWeight: '800', color: 'var(--primary)' }}>
                      {cert.percentage || cert.score || 0}%
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#64748b', fontFamily: 'monospace', fontSize: '0.775rem' }}>
                      {cert.verificationId || 'PENDING'}
                    </td>
                    <td style={{ padding: '0.9rem 1rem' }}>
                      <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.725rem', fontWeight: '800' }}>
                        ⏳ Pending Approval
                      </span>
                    </td>
                    <td style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button
                          onClick={() => handleOpenReviewModal(cert)}
                          className="btn btn-outline"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.775rem', color: '#4f46e5', borderColor: '#c7d2fe', fontWeight: '800' }}
                        >
                          <Edit3 size={13} /> Review & Edit
                        </button>
                        <button
                          onClick={() => handleReject(cert._id)}
                          disabled={processingId === cert._id}
                          className="btn btn-outline"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.775rem', color: '#dc2626', borderColor: '#fca5a5' }}
                        >
                          <XCircle size={13} /> Reject
                        </button>
                        <button
                          onClick={() => handleQuickApprove(cert._id)}
                          disabled={processingId === cert._id}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.775rem', background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none' }}
                        >
                          <CheckCircle size={13} /> Quick Approve
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ padding: '4rem 2rem', textAlign: 'center', color: '#94a3b8' }}>
                    <Award size={40} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
                    <div style={{ fontSize: '1rem', fontWeight: '700', color: '#475569' }}>No Pending Certificate Approvals</div>
                    <p style={{ fontSize: '0.825rem', margin: '0.25rem 0 0 0' }}>All eligible candidate certificate requests have been processed.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* ── Modal: Certificate Review, Correction & Approval Card ──────────── */}
      <Modal isOpen={isReviewModalOpen} onClose={() => setIsReviewModalOpen(false)} title="Faculty Certificate Verification & Correction Page">
        {selectedCert && (
          <div style={{ maxWidth: '750px', margin: '0 auto' }}>
            
            {/* Live Certificate Preview Seal */}
            <div style={{
              background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
              borderRadius: '16px',
              padding: '1.75rem 2rem',
              color: '#ffffff',
              marginBottom: '1.5rem',
              border: '2px solid #6366f1',
              boxShadow: '0 10px 30px rgba(15,23,42,0.25)',
              position: 'relative',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.15em', color: '#818cf8', fontWeight: '800', marginBottom: '0.5rem' }}>
                INVIGILO CERTIFICATE OF PROFICIENCY
              </div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#ffffff', margin: '0 0 0.5rem 0' }}>
                {editForm.studentName || 'Candidate Name'}
              </h2>
              <p style={{ fontSize: '0.825rem', color: '#cbd5e1', margin: '0 0 1rem 0' }}>
                has successfully fulfilled all proctored examination requirements for <br />
                <strong style={{ color: '#a5b4fc' }}>{editForm.testTitle}</strong> with a final score of <strong style={{ color: '#34d399' }}>{editForm.percentage}%</strong>
              </p>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255,255,255,0.1)', padding: '0.35rem 0.85rem', borderRadius: '999px', fontSize: '0.725rem', color: '#e2e8f0' }}>
                <ShieldCheck size={14} color="#34d399" /> Verification Code: <code>{selectedCert.verificationId || 'PENDING'}</code>
              </div>
            </div>

            {/* Editable Correction Form */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: '800', color: '#0f172a', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Edit3 size={16} color="var(--primary)" /> Faculty Correction Controls
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Candidate Full Name (Edit Spelling)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.studentName}
                    onChange={e => setEditForm({ ...editForm, studentName: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Exam Title / Degree Course</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.testTitle}
                    onChange={e => setEditForm({ ...editForm, testTitle: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Final Score Percentage (%)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={editForm.percentage}
                    onChange={e => setEditForm({ ...editForm, percentage: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Issuing Institutional Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.instituteName}
                    onChange={e => setEditForm({ ...editForm, instituteName: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                onClick={handleSaveCorrections}
                disabled={savingCorrection}
                className="btn btn-outline"
                style={{ fontSize: '0.85rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Save size={16} /> {savingCorrection ? 'Saving...' : 'Save Corrections Only'}
              </button>

              <button
                onClick={handleApproveAndRelease}
                disabled={processingId === selectedCert._id}
                className="btn btn-primary"
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  fontWeight: '800',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.65rem 1.4rem'
                }}
              >
                <Send size={16} /> Approve & Release Certificate to Student Portal
              </button>
            </div>

          </div>
        )}
      </Modal>

    </div>
  );
};

export default CertificateApprovals;
