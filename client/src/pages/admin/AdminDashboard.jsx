import React, { useState, useEffect } from 'react';
import API from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import { Building2, Users, GraduationCap, FileText, Video, AlertTriangle, Plus, Search, ShieldCheck } from 'lucide-react';

const AdminDashboard = () => {
  const [stats, setStats] = useState({});
  const [institutes, setInstitutes] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newInst, setNewInst] = useState({
    instituteName: '',
    registrationNumber: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pinCode: '',
    contactPerson: ''
  });
  const [createError, setCreateError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, instRes, logsRes] = await Promise.all([
        API.get('/admin/dashboard'),
        API.get('/admin/institutes'),
        API.get('/admin/audit-logs')
      ]);

      setStats(statsRes.data.stats || {});
      setInstitutes(instRes.data.institutes || []);
      setAuditLogs(logsRes.data.logs || []);
    } catch (error) {
      console.error('[Admin Dashboard Fetch Error]', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateInstitute = async (e) => {
    e.preventDefault();
    setCreateError('');
    setSubmitting(true);

    try {
      await API.post('/admin/institutes', newInst);
      setIsModalOpen(false);
      setNewInst({
        instituteName: '',
        registrationNumber: '',
        email: '',
        password: '',
        phone: '',
        address: '',
        city: '',
        state: '',
        pinCode: '',
        contactPerson: ''
      });
      fetchDashboardData();
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Failed to create institute');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === 'Active' ? 'Suspended' : 'Active';
    try {
      await API.patch(`/admin/institutes/${id}/status`, { status: nextStatus });
      fetchDashboardData();
    } catch (error) {
      console.error(error);
    }
  };

  const filteredInstitutes = institutes.filter(inst =>
    inst.instituteName.toLowerCase().includes(search.toLowerCase()) ||
    inst.instituteCode.toLowerCase().includes(search.toLowerCase()) ||
    inst.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="page-body">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: '800' }}>Platform Control Dashboard</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            System-wide administrator control panel and registered institution management
          </p>
        </div>

        <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
          <Plus size={18} />
          Create New Institute
        </button>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <StatCard title="Registered Institutes" value={stats.totalInstitutes} icon={Building2} color="var(--primary)" />
        <StatCard title="Total Faculties" value={stats.totalFaculties} icon={Users} color="var(--accent-cyan)" />
        <StatCard title="Enrolled Students" value={stats.totalStudents} icon={GraduationCap} color="var(--accent-emerald)" />
        <StatCard title="Active Live Exams" value={stats.liveTests} icon={Video} color="var(--accent-rose)" />
      </div>

      {/* Institute Management Table */}
      <div className="glass-panel" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '700' }}>Registered Educational Institutes</h3>
          
          <div style={{ position: 'relative', width: '280px' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '2.5rem', padding: '0.5rem 2.5rem' }}
              placeholder="Search code or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Institute Code</th>
                <th>Institute Name</th>
                <th>Registration No.</th>
                <th>Contact Email</th>
                <th>Location</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInstitutes.length > 0 ? (
                filteredInstitutes.map(inst => (
                  <tr key={inst._id}>
                    <td>
                      <strong style={{ color: 'var(--primary)', fontFamily: 'var(--font-code)' }}>
                        {inst.instituteCode}
                      </strong>
                    </td>
                    <td><strong style={{ color: 'var(--text-main)' }}>{inst.instituteName}</strong></td>
                    <td>{inst.registrationNumber}</td>
                    <td>{inst.email}</td>
                    <td>{inst.city || 'San Francisco'}, {inst.state || 'CA'}</td>
                    <td>
                      <span className={`badge badge-${inst.status.toLowerCase()}`}>
                        {inst.status}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => toggleStatus(inst._id, inst.status)}
                        className={`btn ${inst.status === 'Active' ? 'btn-danger' : 'btn-secondary'}`}
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                      >
                        {inst.status === 'Active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    No institutes found matching your query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create Institute */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Register New Educational Institution">
        {createError && (
          <div style={{ padding: '0.75rem', background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {createError}
          </div>
        )}

        <form onSubmit={handleCreateInstitute}>
          <div className="form-group">
            <label className="form-label">Institute Name *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Stanford Technology Institute"
              value={newInst.instituteName}
              onChange={(e) => setNewInst({ ...newInst, instituteName: e.target.value })}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Registration Number *</label>
              <input
                type="text"
                className="form-input"
                placeholder="REG-2026-99"
                value={newInst.registrationNumber}
                onChange={(e) => setNewInst({ ...newInst, registrationNumber: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contact Person</label>
              <input
                type="text"
                className="form-input"
                placeholder="Dean Johnson"
                value={newInst.contactPerson}
                onChange={(e) => setNewInst({ ...newInst, contactPerson: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Institute Email *</label>
              <input
                type="email"
                className="form-input"
                placeholder="admin@institute.edu"
                value={newInst.email}
                onChange={(e) => setNewInst({ ...newInst, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Initial Password *</label>
              <input
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={newInst.password}
                onChange={(e) => setNewInst({ ...newInst, password: e.target.value })}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', marginTop: '1rem' }}>
            {submitting ? 'Generating Credentials...' : 'Create Institute & Generate Code'}
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default AdminDashboard;
