import React, { useContext, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { ThemeContext } from '../../context/ThemeContext';
import BrandLogo from './BrandLogo';
import {
  Sun,
  Moon,
  LogOut,
  ShieldCheck,
  LayoutDashboard,
  Clock,
  FileText,
  Award,
  HelpCircle,
  Plus,
  Video,
  Building2,
  User,
  BookOpen,
  Shield,
  Film,
  Users,
  CheckSquare,
  Bell,
  Search,
  ChevronDown
} from 'lucide-react';

const roleColors = {
  ADMIN:     { bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
  INSTITUTE: { bg: '#e0f2fe', color: '#0c4a6e', border: '#7dd3fc' },
  FACULTY:   { bg: '#eef2ff', color: '#3730a3', border: '#c7d2fe' },
  STUDENT:   { bg: '#f0fdf4', color: '#14532d', border: '#86efac' }
};

const roleNavLinks = {
  ADMIN: [
    { to: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
    { to: '/admin/institutes', label: 'Institutes Control', icon: Building2 },
    { to: '/admin/audit-logs', label: 'Security Audit Logs', icon: FileText }
  ],
  INSTITUTE: [
    { to: '/institute/dashboard', label: 'Institute Control', icon: LayoutDashboard },
    { to: '/institute/faculty', label: 'Faculty Roster', icon: User },
    { to: '/institute/students', label: 'Student Roster', icon: BookOpen }
  ],
  STUDENT: [
    { to: '/student/dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
    { to: '/student/tests', label: 'Upcoming Tests', icon: Clock },
    { to: '/student/results', label: 'Exam Results', icon: FileText },
    { to: '/student/certificates', label: 'My Certificates', icon: Award }
  ]
};

const Header = () => {
  const { user, role, logout } = useContext(AuthContext);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMonitoringDropdown, setShowMonitoringDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const rc = roleColors[role] || roleColors.STUDENT;

  const isMonitoringActive = location.pathname.startsWith('/faculty/attempts') ||
                             location.pathname.startsWith('/faculty/proctoring') ||
                             location.pathname.startsWith('/faculty/recordings');

  const handleNavClick = (path) => {
    setShowMonitoringDropdown(false);
    navigate(path);
  };

  return (
    <header className="top-header" style={{
      background: 'rgba(255, 255, 255, 0.94)',
      backdropFilter: 'blur(12px)',
      borderBottom: '1px solid #e2e8f0',
      boxShadow: '0 2px 14px rgba(0,0,0,0.04)',
      padding: '0 1.5rem',
      height: '68px',
      display: 'flex',
      alignItems: 'center',
      justify: 'space-between',
      position: 'sticky',
      top: 0,
      zIndex: 50
    }}>

      {/* ── Far Left: Brand Logo ───────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
        <NavLink to={`/${(role || 'student').toLowerCase()}/dashboard`} style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
          <BrandLogo subtitle={`${role || 'STUDENT'} PORTAL`} size="medium" />
        </NavLink>
      </div>

      {/* ── Center: Navigation Bar ─────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.35rem',
        background: '#f8fafc',
        padding: '0.3rem',
        borderRadius: '12px',
        border: '1px solid #e2e8f0'
      }}>
        {role === 'FACULTY' ? (
          <>
            {/* 1. Authored Tests */}
            <NavLink
              to="/faculty/dashboard"
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem',
                fontWeight: location.pathname === '/faculty/dashboard' || location.pathname === '/faculty/tests' ? '800' : '600',
                color: location.pathname === '/faculty/dashboard' || location.pathname === '/faculty/tests' ? '#ffffff' : '#475569',
                background: location.pathname === '/faculty/dashboard' || location.pathname === '/faculty/tests' ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                textDecoration: 'none', transition: 'all 0.18s ease'
              }}
            >
              <LayoutDashboard size={14} color={location.pathname === '/faculty/dashboard' ? '#ffffff' : '#6366f1'} />
              <span>Authored Tests</span>
            </NavLink>

            {/* 2. Question Bank */}
            <NavLink
              to="/faculty/questions"
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem',
                fontWeight: location.pathname.startsWith('/faculty/questions') ? '800' : '600',
                color: location.pathname.startsWith('/faculty/questions') ? '#ffffff' : '#475569',
                background: location.pathname.startsWith('/faculty/questions') ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                textDecoration: 'none', transition: 'all 0.18s ease'
              }}
            >
              <HelpCircle size={14} color={location.pathname.startsWith('/faculty/questions') ? '#ffffff' : '#6366f1'} />
              <span>Question Bank</span>
            </NavLink>

            {/* 3. Create Test */}
            <NavLink
              to="/faculty/tests/create"
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem',
                fontWeight: location.pathname.startsWith('/faculty/tests/create') ? '800' : '600',
                color: location.pathname.startsWith('/faculty/tests/create') ? '#ffffff' : '#475569',
                background: location.pathname.startsWith('/faculty/tests/create') ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                textDecoration: 'none', transition: 'all 0.18s ease'
              }}
            >
              <Plus size={14} color={location.pathname.startsWith('/faculty/tests/create') ? '#ffffff' : '#6366f1'} />
              <span>Create Test</span>
            </NavLink>

            {/* 4. Combined Dropdown: Proctoring & Attempts */}
            <div
              style={{ position: 'relative' }}
              onMouseEnter={() => setShowMonitoringDropdown(true)}
              onMouseLeave={() => setShowMonitoringDropdown(false)}
            >
              <button
                onClick={() => setShowMonitoringDropdown(!showMonitoringDropdown)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.35rem',
                  padding: '0.4rem 0.8rem', borderRadius: '8px', fontSize: '0.8rem',
                  fontWeight: isMonitoringActive ? '800' : '600',
                  color: isMonitoringActive ? '#ffffff' : '#475569',
                  background: isMonitoringActive ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                  border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                  boxShadow: isMonitoringActive ? '0 4px 12px rgba(99,102,241,0.28)' : 'none',
                  transition: 'all 0.18s ease'
                }}
              >
                <Video size={14} color={isMonitoringActive ? '#ffffff' : '#6366f1'} />
                <span>Proctoring & Attempts</span>
                <ChevronDown size={13} color={isMonitoringActive ? '#ffffff' : '#64748b'} />
              </button>

              {showMonitoringDropdown && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0,
                  paddingTop: '0.25rem', zIndex: 100, minWidth: '230px'
                }}>
                  <div style={{
                    background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.15)', padding: '0.5rem',
                    display: 'flex', flexDirection: 'column', gap: '0.3rem'
                  }}>
                    <NavLink
                      to="/faculty/attempts"
                      onClick={() => setShowMonitoringDropdown(false)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.65rem',
                        padding: '0.55rem 0.85rem', borderRadius: '8px',
                        textDecoration: 'none', fontSize: '0.825rem', fontWeight: '700',
                        color: location.pathname.startsWith('/faculty/attempts') ? '#4338ca' : '#1e293b',
                        background: location.pathname.startsWith('/faculty/attempts') ? '#eef2ff' : 'transparent',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Users size={16} color="#6366f1" />
                      <div>
                        <div style={{ fontWeight: '800', color: '#0f172a' }}>Student Attempts</div>
                        <div style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '400' }}>Review answer sheets & grade</div>
                      </div>
                    </NavLink>

                    <NavLink
                      to="/faculty/proctoring"
                      onClick={() => setShowMonitoringDropdown(false)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.65rem',
                        padding: '0.55rem 0.85rem', borderRadius: '8px',
                        textDecoration: 'none', fontSize: '0.825rem', fontWeight: '700',
                        color: location.pathname.startsWith('/faculty/proctoring') ? '#4338ca' : '#1e293b',
                        background: location.pathname.startsWith('/faculty/proctoring') ? '#eef2ff' : 'transparent',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Video size={16} color="#6366f1" />
                      <div>
                        <div style={{ fontWeight: '800', color: '#0f172a' }}>Live Proctoring Grid</div>
                        <div style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '400' }}>Real-time camera feeds</div>
                      </div>
                    </NavLink>

                    <NavLink
                      to="/faculty/recordings"
                      onClick={() => setShowMonitoringDropdown(false)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.65rem',
                        padding: '0.55rem 0.85rem', borderRadius: '8px',
                        textDecoration: 'none', fontSize: '0.825rem', fontWeight: '700',
                        color: location.pathname.startsWith('/faculty/recordings') ? '#4338ca' : '#1e293b',
                        background: location.pathname.startsWith('/faculty/recordings') ? '#eef2ff' : 'transparent',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Film size={16} color="#6366f1" />
                      <div>
                        <div style={{ fontWeight: '800', color: '#0f172a' }}>Exam Recordings</div>
                        <div style={{ fontSize: '0.675rem', color: '#64748b', fontWeight: '400' }}>Screen video playback & timeline</div>
                      </div>
                    </NavLink>
                  </div>
                </div>
              )}
            </div>

            {/* 5. Results Review */}
            <NavLink
              to="/faculty/results"
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem',
                fontWeight: location.pathname.startsWith('/faculty/results') ? '800' : '600',
                color: location.pathname.startsWith('/faculty/results') ? '#ffffff' : '#475569',
                background: location.pathname.startsWith('/faculty/results') ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                textDecoration: 'none', transition: 'all 0.18s ease'
              }}
            >
              <Award size={14} color={location.pathname.startsWith('/faculty/results') ? '#ffffff' : '#6366f1'} />
              <span>Results</span>
            </NavLink>

            {/* 6. Certificates */}
            <NavLink
              to="/faculty/certificates"
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem',
                fontWeight: location.pathname.startsWith('/faculty/certificates') ? '800' : '600',
                color: location.pathname.startsWith('/faculty/certificates') ? '#ffffff' : '#475569',
                background: location.pathname.startsWith('/faculty/certificates') ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                textDecoration: 'none', transition: 'all 0.18s ease'
              }}
            >
              <CheckSquare size={14} color={location.pathname.startsWith('/faculty/certificates') ? '#ffffff' : '#6366f1'} />
              <span>Certificates</span>
            </NavLink>
          </>
        ) : (
          /* Student/Admin/Institute default links */
          roleNavLinks[role]?.map(link => {
            const Icon = link.icon;
            const isActive = location.pathname === link.to;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.4rem',
                  padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem',
                  fontWeight: isActive ? '800' : '600',
                  color: isActive ? '#ffffff' : '#475569',
                  background: isActive ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                  textDecoration: 'none', transition: 'all 0.18s ease'
                }}
              >
                <Icon size={14} color={isActive ? '#ffffff' : '#6366f1'} />
                <span>{link.label}</span>
              </NavLink>
            );
          })
        )}
      </div>

      {/* ── Right: Controls, Notifications & Profile ─────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        {/* Notifications Bell */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            title="Notifications & Security Alerts"
            style={{
              width: 36, height: 36, borderRadius: '8px',
              background: '#f8fafc', border: '1px solid #e2e8f0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: '#475569', position: 'relative'
            }}
          >
            <Bell size={16} />
            <span style={{
              position: 'absolute', top: 5, right: 5,
              width: 8, height: 8, borderRadius: '50%',
              background: '#ef4444', border: '2px solid #ffffff'
            }} />
          </button>

          {showNotifications && (
            <div style={{
              position: 'absolute', top: '46px', right: 0,
              width: '320px', background: '#ffffff',
              border: '1px solid #cbd5e1', borderRadius: '12px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.12)', padding: '1rem',
              zIndex: 100
            }}>
              <div style={{ fontSize: '0.875rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Real-Time Alerts</span>
                <span style={{ fontSize: '0.7rem', color: '#6366f1', background: '#eef2ff', padding: '0.15rem 0.5rem', borderRadius: '999px' }}>Live Engine</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.775rem' }}>
                <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', padding: '0.55rem', color: '#15803d' }}>
                  ✓ AI Proctoring Engine monitoring live sessions.
                </div>
                <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: '8px', padding: '0.55rem', color: '#b45309' }}>
                  ⏳ Candidate certificate approvals pending review.
                </div>
              </div>
            </div>
          )}
        </div>

        {user && (
          <div
            style={{ position: 'relative' }}
            onMouseEnter={() => setShowProfileDropdown(true)}
            onMouseLeave={() => setShowProfileDropdown(false)}
          >
            {/* User Profile Trigger Button */}
            <div
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.6rem',
                background: '#f8fafc', border: '1px solid #e2e8f0',
                borderRadius: '10px', padding: '0.35rem 0.75rem 0.35rem 0.45rem',
                cursor: 'pointer', transition: 'all 0.15s ease'
              }}
            >
              <div style={{
                width: 30, height: 30, borderRadius: '8px',
                background: 'linear-gradient(135deg, #6366f1, #818cf8)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', fontWeight: '800', fontSize: '0.8rem',
                overflow: 'hidden'
              }}>
                {user.profilePhotoUrl ? (
                  <img src={user.profilePhotoUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  user.name ? user.name.charAt(0).toUpperCase() : 'U'
                )}
              </div>

              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a', lineHeight: 1.1 }}>
                  {user.name}
                </div>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
                  fontSize: '0.625rem', fontWeight: '800',
                  color: rc.color,
                  background: rc.bg, border: `1px solid ${rc.border}`,
                  borderRadius: '4px', padding: '0 0.35rem', lineHeight: '1.4'
                }}>
                  {role} ▾
                </div>
              </div>
            </div>

            {/* Profile Dropdown Popover */}
            {showProfileDropdown && (
              <div style={{
                position: 'absolute', top: '100%', right: 0,
                paddingTop: '0.25rem', zIndex: 100, minWidth: '220px'
              }}>
                <div style={{
                  background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.15)', padding: '0.5rem',
                  display: 'flex', flexDirection: 'column', gap: '0.3rem'
                }}>
                  <div style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.85rem' }}>{user.name}</div>
                    <div style={{ fontSize: '0.725rem', color: '#64748b' }}>{user.email || 'faculty@institute.edu'}</div>
                  </div>

                  <NavLink
                    to="/profile"
                    onClick={() => setShowProfileDropdown(false)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.55rem',
                      padding: '0.5rem 0.75rem', borderRadius: '8px',
                      textDecoration: 'none', fontSize: '0.8rem', fontWeight: '700',
                      color: '#334155', transition: 'all 0.15s ease'
                    }}
                  >
                    <User size={15} color="#6366f1" />
                    <span>My Profile & Settings</span>
                  </NavLink>

                  <div style={{ borderTop: '1px solid #e2e8f0', margin: '0.2rem 0' }} />

                  {/* Exit / Logout button inside Profile Dropdown */}
                  <button
                    onClick={() => {
                      setShowProfileDropdown(false);
                      logout();
                    }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.55rem',
                      width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px',
                      background: '#fff1f2', border: '1px solid #fecdd3',
                      color: '#be123c', fontWeight: '800', fontSize: '0.8rem',
                      cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s ease'
                    }}
                  >
                    <LogOut size={15} color="#be123c" />
                    <span>Sign Out & Exit</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
