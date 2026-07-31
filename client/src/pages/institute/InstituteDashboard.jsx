import React, { useState, useEffect } from 'react';
import API from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import { Users, GraduationCap, FileText, Video, CheckCircle, XCircle, Plus, BookOpen, Layers } from 'lucide-react';

const InstituteDashboard = () => {
  const [stats, setStats] = useState({});
  const [faculties, setFaculties] = useState([]);
  const [students, setStudents] = useState([]);
  const [activeTab, setActiveTab] = useState('faculty');

  // Modal State for Faculty Registration
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newFaculty, setNewFaculty] = useState({
    name: '',
    email: '',
    password: '',
    employeeId: '',
    department: 'Computer Science',
    designation: 'Assistant Professor',
    phone: '',
    subject: 'Web Architecture & Cloud Security'
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [dashRes, facRes, studRes] = await Promise.all([
        API.get('/institute/dashboard'),
        API.get('/institute/faculties'),
        API.get('/institute/students')
      ]);

      setStats(dashRes.data.stats || {});
      setFaculties(facRes.data.faculties || []);
      setStudents(studRes.data.students || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegisterFaculty = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await API.post('/institute/faculties', newFaculty);
      setIsModalOpen(false);
      setNewFaculty({
        name: '',
        email: '',
        password: '',
        employeeId: '',
        department: 'Computer Science',
        designation: 'Assistant Professor',
        phone: '',
        subject: ''
      });
      fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register faculty');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-body">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: '800' }}>Institute Operations Portal</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Manage academic departments, faculty registration, student enrollment, and examination oversight
          </p>
        </div>

        <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
          <Plus size={18} />
          Register Faculty Member
        </button>
      </div>

      <div className="stats-grid">
        <StatCard title="Enrolled Students" value={stats.totalStudents} icon={GraduationCap} color="var(--primary)" />
        <StatCard title="Active Faculty" value={stats.totalFaculty} icon={Users} color="var(--accent-cyan)" />
        <StatCard title="Total Examinations" value={stats.totalTests} icon={FileText} color="var(--secondary)" />
        <StatCard title="Students Passed" value={stats.totalPassed} icon={CheckCircle} color="var(--accent-emerald)" />
      </div>

      {/* Tabs Nav */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
        <button
          onClick={() => setActiveTab('faculty')}
          className={`btn ${activeTab === 'faculty' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          <Users size={16} />
          Faculty Members ({faculties.length})
        </button>
        <button
          onClick={() => setActiveTab('students')}
          className={`btn ${activeTab === 'students' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          <GraduationCap size={16} />
          Student Registry ({students.length})
        </button>
      </div>

      {/* Tab 1: Faculty */}
      {activeTab === 'faculty' && (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Faculty Code</th>
                  <th>Employee ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {faculties.length > 0 ? (
                  faculties.map(fac => (
                    <tr key={fac._id}>
                      <td><strong style={{ color: 'var(--primary)', fontFamily: 'var(--font-code)' }}>{fac.facultyIdCode}</strong></td>
                      <td>{fac.employeeId}</td>
                      <td><strong style={{ color: 'var(--text-main)' }}>{fac.name}</strong></td>
                      <td>{fac.email}</td>
                      <td>{fac.department}</td>
                      <td>{fac.designation}</td>
                      <td><span className={`badge badge-${fac.status.toLowerCase()}`}>{fac.status}</span></td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No faculty members registered yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Students */}
      {activeTab === 'students' && (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Student Code</th>
                  <th>Enrollment #</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Course</th>
                  <th>Year & Semester</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {students.length > 0 ? (
                  students.map(st => (
                    <tr key={st._id}>
                      <td><strong style={{ color: 'var(--accent-emerald)', fontFamily: 'var(--font-code)' }}>{st.studentIdCode}</strong></td>
                      <td>{st.enrollmentNumber}</td>
                      <td><strong style={{ color: 'var(--text-main)' }}>{st.name}</strong></td>
                      <td>{st.email}</td>
                      <td>{st.course}</td>
                      <td>Year {st.academicYear} | Sem {st.semester}</td>
                      <td><span className={`badge badge-${st.status.toLowerCase()}`}>{st.status}</span></td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No enrolled students found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Register Faculty */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Register Faculty Member">
        {error && (
          <div style={{ padding: '0.75rem', background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleRegisterFaculty}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                className="form-input"
                placeholder="Dr. Sarah Jenkins"
                value={newFaculty.name}
                onChange={(e) => setNewFaculty({ ...newFaculty, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Employee ID *</label>
              <input
                type="text"
                className="form-input"
                placeholder="EMP-7711"
                value={newFaculty.employeeId}
                onChange={(e) => setNewFaculty({ ...newFaculty, employeeId: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <input
                type="email"
                className="form-input"
                placeholder="faculty@git.edu"
                value={newFaculty.email}
                onChange={(e) => setNewFaculty({ ...newFaculty, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <input
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={newFaculty.password}
                onChange={(e) => setNewFaculty({ ...newFaculty, password: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Department *</label>
              <input
                type="text"
                className="form-input"
                value={newFaculty.department}
                onChange={(e) => setNewFaculty({ ...newFaculty, department: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Designation</label>
              <input
                type="text"
                className="form-input"
                value={newFaculty.designation}
                onChange={(e) => setNewFaculty({ ...newFaculty, designation: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', marginTop: '1rem' }}>
            {submitting ? 'Registering...' : 'Complete Faculty Registration'}
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default InstituteDashboard;
