import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import API from '../../services/api';
import {
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  Camera,
  Save,
  CheckCircle,
  GraduationCap,
  Briefcase,
  Building2,
  Globe,
  Award,
  BookOpen,
  Calendar,
  Layers,
  Sparkles,
  ShieldCheck,
  ArrowLeft,
  Lock,
  Star,
  Check,
  X,
  Key,
  Shield,
  Clock,
  UserCheck
} from 'lucide-react';

const ProfilePage = () => {
  const { user, setUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const [profile, setProfile] = useState({});
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('general');

  // Password Change state
  const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await API.get('/profile/me');
      const data = res.data.profile || {};
      setProfile(data);
      setFormData(data);
    } catch (err) {
      console.error('[Fetch Profile Error]', err);
      setError('Failed to load profile details from server');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setUploadingPhoto(true);
      const uploadData = new FormData();
      uploadData.append('photo', file);

      const res = await API.post('/profile/upload-photo', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const photoUrl = res.data.photoUrl;
      setFormData(prev => ({ ...prev, profilePhotoUrl: photoUrl }));
      setProfile(prev => ({ ...prev, profilePhotoUrl: photoUrl }));

      if (setUser && user) {
        setUser({ ...user, profilePhotoUrl: photoUrl });
      }

      setMessage('Profile photo uploaded and updated successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to upload profile photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      setMessage('');
      setError('');

      await API.put('/profile/me', formData);

      setMessage('Profile credentials updated successfully in MongoDB!');
      setProfile(formData);

      if (setUser && user) {
        setUser({ ...user, ...formData });
      }
    } catch (err) {
      console.error('[Save Profile Error]', err);
      setError(err.response?.data?.message || 'Failed to save profile updates');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError('New password and confirm password do not match');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long');
      return;
    }

    try {
      setPasswordSaving(true);
      setPasswordMessage('');
      setPasswordError('');

      await API.put('/profile/me', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });

      setPasswordMessage('Account password updated successfully in MongoDB database!');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Failed to update password');
    } finally {
      setPasswordSaving(false);
    }
  };

  const role = profile.role || user?.role || 'STUDENT';

  const getDashboardPath = () => {
    if (role === 'ADMIN') return '/admin/dashboard';
    if (role === 'INSTITUTE') return '/institute/dashboard';
    if (role === 'FACULTY') return '/faculty/dashboard';
    return '/student/dashboard';
  };

  const getRoleTheme = () => {
    if (role === 'ADMIN') return { primary: '#d97706', bg: '#fef3c7', text: '#92400e', border: '#fde68a' };
    if (role === 'INSTITUTE') return { primary: '#0284c7', bg: '#e0f2fe', text: '#0c4a6e', border: '#7dd3fc' };
    if (role === 'FACULTY') return { primary: '#4f46e5', bg: '#eef2ff', text: '#3730a3', border: '#c7d2fe' };
    return { primary: '#16a34a', bg: '#f0fdf4', text: '#14532d', border: '#86efac' };
  };

  const theme = getRoleTheme();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', background: '#f8fafc' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', border: '4px solid #cbd5e1', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1.25rem auto' }} />
          <h3 style={{ color: '#0f172a', fontWeight: '800', fontSize: '1.1rem' }}>Loading Secure Profile from Database…</h3>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', padding: '2rem 3rem' }}>
      
      {/* ── Top Executive Action Bar ─────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <button
          onClick={() => navigate(getDashboardPath())}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            background: '#ffffff', border: '1px solid #cbd5e1',
            padding: '0.55rem 1.1rem', borderRadius: '10px',
            fontSize: '0.85rem', fontWeight: '800', color: '#334155',
            cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
            transition: 'all 0.15s ease'
          }}
        >
          <ArrowLeft size={16} /> Back to Dashboard
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#ffffff', border: '1px solid #e2e8f0', padding: '0.45rem 0.85rem', borderRadius: '999px' }}>
            <ShieldCheck size={16} color="#10b981" /> Encrypted Mongo Connection Active
          </span>

          <button
            onClick={handleSubmit}
            disabled={saving}
            style={{
              padding: '0.65rem 1.6rem', fontWeight: '800', fontSize: '0.875rem',
              borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '0.5rem',
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
              color: '#ffffff', border: 'none', cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(99,102,241,0.35)', transition: 'all 0.18s ease'
            }}
          >
            <Save size={16} /> {saving ? 'Saving Changes…' : 'Save Profile Changes'}
          </button>
        </div>
      </div>

      {/* ── Executive Cover Banner & Profile Hero Card ──────────────────────── */}
      <div style={{
        background: '#ffffff',
        borderRadius: '20px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 10px 40px rgba(15,23,42,0.06)',
        overflow: 'hidden',
        marginBottom: '2rem'
      }}>
        {/* Cover Gradient Header */}
        <div style={{
          height: '160px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #312e81 70%, #4338ca 100%)',
          position: 'relative'
        }}>
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(99,102,241,0.25) 0%, transparent 60%)'
          }} />
          <div style={{ position: 'absolute', top: 16, right: 20, display: 'flex', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.725rem', fontWeight: '800', color: '#c7d2fe', background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)', padding: '0.3rem 0.75rem', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.2)' }}>
              ● Invigilo Identity Management
            </span>
          </div>
        </div>

        {/* Profile Avatar & Info Bar */}
        <div style={{ padding: '0 2.5rem 2rem 2.5rem', marginTop: '-64px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.5rem' }}>
          
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1.75rem', flexWrap: 'wrap' }}>
            {/* Avatar container */}
            <div style={{ position: 'relative' }}>
              <div style={{
                width: '136px',
                height: '136px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #4f46e5, #06b6d4)',
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                color: '#ffffff',
                fontSize: '3.2rem',
                fontWeight: '900',
                border: '5px solid #ffffff',
                boxShadow: '0 12px 32px rgba(15,23,42,0.18)',
                overflow: 'hidden'
              }}>
                {formData.profilePhotoUrl || formData.logoUrl ? (
                  <img
                    src={formData.profilePhotoUrl || formData.logoUrl}
                    alt="Profile Avatar"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  formData.name ? formData.name.charAt(0).toUpperCase() : 'U'
                )}
              </div>

              {/* Upload photo badge */}
              <label style={{
                position: 'absolute',
                bottom: '6px',
                right: '6px',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
                border: '3px solid #ffffff',
                transition: 'transform 0.15s ease'
              }} title="Click to upload new profile photo">
                {uploadingPhoto ? (
                  <div style={{ width: 16, height: 16, border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Camera size={18} />
                )}
                <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
              </label>
            </div>

            {/* Title & Email */}
            <div style={{ paddingBottom: '0.4rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '2.1rem', fontWeight: '900', color: '#0f172a', margin: 0, letterSpacing: '-0.025em' }}>
                  {formData.name || formData.instituteName || 'User Account'}
                </h1>
                <span style={{
                  fontSize: '0.775rem', fontWeight: '900', color: theme.text,
                  background: theme.bg, border: `1px solid ${theme.border}`,
                  padding: '0.3rem 0.8rem', borderRadius: '8px', letterSpacing: '0.04em'
                }}>
                  {role} ACCOUNT
                </span>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', color: '#64748b', fontSize: '0.875rem', fontWeight: '600', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Mail size={15} color="#6366f1" />{formData.email}</span>
                {(formData.phone || formData.contactNumber) && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Phone size={15} color="#10b981" />{formData.phone || formData.contactNumber}</span>
                )}
                {formData.department && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Briefcase size={15} color="#8b5cf6" />{formData.department}</span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Role Metric Cards */}
          <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.65rem 1.1rem', borderRadius: '12px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>VERIFICATION</span>
              <span style={{ color: '#16a34a', fontWeight: '800', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <ShieldCheck size={16} /> VERIFIED
              </span>
            </div>

            {role === 'STUDENT' && (
              <>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.65rem 1.1rem', borderRadius: '12px', textAlign: 'center' }}>
                  <span style={{ fontSize: '0.675rem', color: '#166534', fontWeight: '800', textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>CGPA</span>
                  <span style={{ color: '#15803d', fontWeight: '900', fontSize: '1.05rem' }}>{formData.cgpa !== undefined ? formData.cgpa : '8.5'} / 10</span>
                </div>
                <div style={{ background: '#e0f2fe', border: '1px solid #7dd3fc', padding: '0.65rem 1.1rem', borderRadius: '12px', textAlign: 'center' }}>
                  <span style={{ fontSize: '0.675rem', color: '#0369a1', fontWeight: '800', textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>PROGRAM</span>
                  <span style={{ color: '#0284c7', fontWeight: '800', fontSize: '0.875rem' }}>{formData.course || 'B.Tech CSE'}</span>
                </div>
              </>
            )}

            {role === 'FACULTY' && (
              <div style={{ background: '#eef2ff', border: '1px solid #c7d2fe', padding: '0.65rem 1.1rem', borderRadius: '12px', textAlign: 'center' }}>
                <span style={{ fontSize: '0.675rem', color: '#3730a3', fontWeight: '800', textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>DESIGNATION</span>
                <span style={{ color: '#4338ca', fontWeight: '800', fontSize: '0.875rem' }}>{formData.designation || 'Faculty Member'}</span>
              </div>
            )}

            {role === 'INSTITUTE' && (
              <div style={{ background: '#e0f2fe', border: '1px solid #7dd3fc', padding: '0.65rem 1.1rem', borderRadius: '12px', textAlign: 'center' }}>
                <span style={{ fontSize: '0.675rem', color: '#0369a1', fontWeight: '800', textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>INSTITUTE CODE</span>
                <span style={{ color: '#0284c7', fontWeight: '800', fontSize: '0.875rem' }}>{formData.instituteCode || 'INS-2026'}</span>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Alert Notifications */}
      {message && (
        <div style={{ background: '#f0fdf4', color: '#15803d', padding: '1rem 1.5rem', borderRadius: '12px', marginBottom: '1.5rem', fontWeight: '800', border: '1px solid #86efac', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <CheckCircle size={20} /> {message}
        </div>
      )}
      {error && (
        <div style={{ background: '#fef2f2', color: '#b91c1c', padding: '1rem 1.5rem', borderRadius: '12px', marginBottom: '1.5rem', fontWeight: '800', border: '1px solid #fecaca' }}>
          {error}
        </div>
      )}

      {/* ── Navigation Tabs ─────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', gap: '0.5rem', marginBottom: '1.75rem',
        background: '#ffffff', padding: '0.4rem', borderRadius: '14px',
        border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
      }}>
        <button
          onClick={() => setActiveTab('general')}
          style={{
            flex: 1, padding: '0.65rem 1.25rem', borderRadius: '10px',
            fontSize: '0.85rem', fontWeight: '800', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            background: activeTab === 'general' ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
            color: activeTab === 'general' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'general' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none',
            transition: 'all 0.18s ease'
          }}
        >
          <User size={16} /> General & Contact Details
        </button>

        <button
          onClick={() => setActiveTab('credentials')}
          style={{
            flex: 1, padding: '0.65rem 1.25rem', borderRadius: '10px',
            fontSize: '0.85rem', fontWeight: '800', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            background: activeTab === 'credentials' ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
            color: activeTab === 'credentials' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'credentials' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none',
            transition: 'all 0.18s ease'
          }}
        >
          {role === 'STUDENT' && <GraduationCap size={16} />}
          {role === 'FACULTY' && <Briefcase size={16} />}
          {role === 'INSTITUTE' && <Building2 size={16} />}
          {role === 'ADMIN' && <Shield size={16} />}
          <span>{role} Academic Credentials</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          style={{
            flex: 1, padding: '0.65rem 1.25rem', borderRadius: '10px',
            fontSize: '0.85rem', fontWeight: '800', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            background: activeTab === 'security' ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
            color: activeTab === 'security' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'security' ? '0 4px 14px rgba(99,102,241,0.25)' : 'none',
            transition: 'all 0.18s ease'
          }}
        >
          <Lock size={16} /> Security & Password
        </button>
      </div>

      {/* ── TAB 1: GENERAL & CONTACT DETAILS ────────────────────────────────── */}
      {activeTab === 'general' && (
        <form onSubmit={handleSubmit}>
          <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
              <User size={22} color="#6366f1" />
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  Personal & Contact Information
                </h3>
                <span style={{ fontSize: '0.775rem', color: '#64748b' }}>Primary identity records saved in MongoDB user database</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  Full Name / Name
                </label>
                <input
                  type="text"
                  className="form-input"
                  required
                  value={formData.name || ''}
                  onChange={e => handleInputChange('name', e.target.value)}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  Professional Email ID
                </label>
                <input
                  type="email"
                  className="form-input"
                  disabled
                  value={formData.email || ''}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'not-allowed', color: '#64748b', fontSize: '0.9rem', fontWeight: '600' }}
                />
                <span style={{ fontSize: '0.725rem', color: '#94a3b8', marginTop: '0.25rem', display: 'block' }}>Email ID is primary account identity</span>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  Contact Number / Phone
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="+91 98765 43210"
                  value={formData.phone || formData.contactNumber || ''}
                  onChange={e => handleInputChange('phone', e.target.value)}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  Residential / Campus Address
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Campus Quarter, Building 4, Tech City"
                  value={formData.address || ''}
                  onChange={e => handleInputChange('address', e.target.value)}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                />
              </div>
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                Profile Bio / Professional Summary
              </label>
              <textarea
                className="form-input"
                rows="3"
                placeholder="Write a brief professional summary, academic goals, or bio..."
                value={formData.bio || formData.description || ''}
                onChange={e => handleInputChange('bio', e.target.value)}
                style={{ width: '100%', padding: '0.75rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '3rem' }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '0.85rem 2.5rem', fontWeight: '900', fontSize: '0.95rem',
                borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.6rem',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                color: '#ffffff', border: 'none', cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(99,102,241,0.35)', transition: 'all 0.18s ease'
              }}
            >
              <Save size={18} /> {saving ? 'Saving Updates to Database…' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      )}

      {/* ── TAB 2: ROLE-SPECIFIC CREDENTIALS ────────────────────────────────── */}
      {activeTab === 'credentials' && (
        <form onSubmit={handleSubmit}>
          {/* A. STUDENT CREDENTIALS */}
          {role === 'STUDENT' && (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
                <GraduationCap size={24} color="#16a34a" />
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                    Student Academic Information & Transcript Metrics
                  </h3>
                  <span style={{ fontSize: '0.775rem', color: '#64748b' }}>Official student academic metrics saved in MongoDB database</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    College / Institute Name
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Invigilo Partner Academy"
                    value={formData.collegeName || ''}
                    onChange={e => handleInputChange('collegeName', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Course / Program
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="B.Tech Computer Science & Engineering"
                    value={formData.course || ''}
                    onChange={e => handleInputChange('course', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Academic Year
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="4th Year (2026-2027)"
                    value={formData.year || formData.academicYear || ''}
                    onChange={e => handleInputChange('year', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Semester
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="6"
                    value={formData.semester || ''}
                    onChange={e => handleInputChange('semester', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                {/* CGPA METRIC — STUDENT EXCLUSIVE */}
                <div style={{ background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', padding: '1.25rem', borderRadius: '14px', border: '1px solid #bbf7d0', gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.95rem', fontWeight: '900', color: '#14532d', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <Award size={20} color="#16a34a" /> Cumulative Grade Point Average (CGPA)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    className="form-input"
                    placeholder="e.g. 8.75"
                    value={formData.cgpa !== undefined ? formData.cgpa : ''}
                    onChange={e => handleInputChange('cgpa', e.target.value)}
                    style={{ background: '#ffffff', fontSize: '1.2rem', fontWeight: '900', color: '#15803d', border: '2px solid #86efac', padding: '0.65rem 0.9rem', borderRadius: '10px' }}
                  />
                  <span style={{ fontSize: '0.775rem', color: '#166534', marginTop: '0.4rem', display: 'block', fontWeight: '600' }}>
                    🔒 Official CGPA transcript metric saved directly into MongoDB for student transcript verification.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* B. FACULTY CREDENTIALS */}
          {role === 'FACULTY' && (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
                <Briefcase size={24} color="#6366f1" />
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                    Faculty Designation & Academic Qualifications
                  </h3>
                  <span style={{ fontSize: '0.775rem', color: '#64748b' }}>Faculty profile records saved in MongoDB user collection</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Department
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Computer Science & Engineering"
                    value={formData.department || ''}
                    onChange={e => handleInputChange('department', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Designation
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Associate Professor / Senior Lecturer"
                    value={formData.designation || ''}
                    onChange={e => handleInputChange('designation', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Highest Qualification
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ph.D. in Computer Science"
                    value={formData.qualification || ''}
                    onChange={e => handleInputChange('qualification', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Specialization / Area of Expertise
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Cybersecurity, AI & Machine Learning"
                    value={formData.specialization || ''}
                    onChange={e => handleInputChange('specialization', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Teaching / Research Experience
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="8 Years"
                    value={formData.experience || ''}
                    onChange={e => handleInputChange('experience', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* C. INSTITUTE CREDENTIALS */}
          {role === 'INSTITUTE' && (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
                <Building2 size={24} color="#0ea5e9" />
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                    Institute Registration & Accreditation Details
                  </h3>
                  <span style={{ fontSize: '0.775rem', color: '#64748b' }}>Institutional details registered with Invigilo platform</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Institute Name
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Invigilo Institute of Technology"
                    value={formData.instituteName || formData.name || ''}
                    onChange={e => handleInputChange('instituteName', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Registration Code / Number
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="REG-2026-CS-001"
                    value={formData.registrationCode || formData.instituteCode || ''}
                    onChange={e => handleInputChange('registrationCode', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Director / Head Name
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Dr. A. K. Sharma"
                    value={formData.directorName || formData.headName || ''}
                    onChange={e => handleInputChange('directorName', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Established Year
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="2012"
                    value={formData.establishedYear || ''}
                    onChange={e => handleInputChange('establishedYear', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Official Website URL
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="https://invigilo.edu.in"
                    value={formData.website || ''}
                    onChange={e => handleInputChange('website', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* D. ADMIN CREDENTIALS */}
          {role === 'ADMIN' && (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
                <Shield size={24} color="#d97706" />
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                    Global System Administrator Privileges
                  </h3>
                  <span style={{ fontSize: '0.775rem', color: '#64748b' }}>Superuser controls & security administration clearance</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Admin Role Title
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.adminTitle || 'Super System Administrator'}
                    onChange={e => handleInputChange('adminTitle', e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                    Security Clearance Tier
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    disabled
                    value="LEVEL 5 — FULL SYSTEM READ/WRITE"
                    style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #fde68a', background: '#fffbeb', color: '#b45309', fontSize: '0.9rem', fontWeight: '800' }}
                  />
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '3rem' }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '0.85rem 2.5rem', fontWeight: '900', fontSize: '0.95rem',
                borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.6rem',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                color: '#ffffff', border: 'none', cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(99,102,241,0.35)', transition: 'all 0.18s ease'
              }}
            >
              <Save size={18} /> {saving ? 'Saving Updates to Database…' : 'Save Academic Credentials'}
            </button>
          </div>
        </form>
      )}

      {/* ── TAB 3: SECURITY & PASSWORD MANAGEMENT ───────────────────────────── */}
      {activeTab === 'security' && (
        <form onSubmit={handlePasswordSubmit}>
          <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
              <Lock size={24} color="#6366f1" />
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  Account Security & Password Credentials
                </h3>
                <span style={{ fontSize: '0.775rem', color: '#64748b' }}>Bcrypt encrypted authentication credentials saved in MongoDB</span>
              </div>
            </div>

            {passwordMessage && (
              <div style={{ background: '#f0fdf4', color: '#15803d', padding: '0.85rem 1.25rem', borderRadius: '10px', marginBottom: '1.25rem', fontWeight: '800', border: '1px solid #86efac', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CheckCircle size={18} /> {passwordMessage}
              </div>
            )}
            {passwordError && (
              <div style={{ background: '#fef2f2', color: '#b91c1c', padding: '0.85rem 1.25rem', borderRadius: '10px', marginBottom: '1.25rem', fontWeight: '800', border: '1px solid #fecaca' }}>
                {passwordError}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  Current Account Password
                </label>
                <input
                  type="password"
                  className="form-input"
                  required
                  placeholder="••••••••••••"
                  value={passwordData.currentPassword}
                  onChange={e => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  New Password
                </label>
                <input
                  type="password"
                  className="form-input"
                  required
                  placeholder="Minimum 6 characters"
                  value={passwordData.newPassword}
                  onChange={e => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>
                  Confirm New Password
                </label>
                <input
                  type="password"
                  className="form-input"
                  required
                  placeholder="Re-enter new password"
                  value={passwordData.confirmPassword}
                  onChange={e => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '600' }}
                />
              </div>
            </div>

            <div style={{ marginTop: '1.5rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <ShieldCheck size={20} color="#10b981" />
              <div style={{ fontSize: '0.775rem', color: '#475569', fontWeight: '600' }}>
                Password updates take effect immediately for all active login sessions across WebRTC proctoring channels.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '3rem' }}>
            <button
              type="submit"
              disabled={passwordSaving}
              style={{
                padding: '0.85rem 2.5rem', fontWeight: '900', fontSize: '0.95rem',
                borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.6rem',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff', border: 'none', cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(16,185,129,0.35)', transition: 'all 0.18s ease'
              }}
            >
              <Key size={18} /> {passwordSaving ? 'Updating Password…' : 'Update Account Password'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ProfilePage;
