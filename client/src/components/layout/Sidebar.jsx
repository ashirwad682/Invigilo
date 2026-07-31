import React, { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  Shield,
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  HelpCircle,
  FileText,
  Video,
  Award,
  FileSpreadsheet,
  Layers,
  BookOpen,
  ClipboardList,
  Medal,
  User
} from 'lucide-react';

const roleConfig = {
  ADMIN: {
    label: 'Admin Console',
    gradient: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    accent: '#6366f1',
    lightBg: '#eef2ff',
    links: [
      { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
      { to: '/admin/institutes', label: 'Institute Management', icon: Building2 },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileSpreadsheet },
      { to: '/profile', label: 'My Profile', icon: User }
    ]
  },
  INSTITUTE: {
    label: 'Institute Portal',
    gradient: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
    accent: '#0ea5e9',
    lightBg: '#e0f2fe',
    links: [
      { to: '/institute/dashboard', label: 'Institute Dashboard', icon: LayoutDashboard },
      { to: '/institute/faculties', label: 'Faculty Management', icon: Users },
      { to: '/institute/students', label: 'Student Management', icon: GraduationCap },
      { to: '/institute/departments', label: 'Departments', icon: Layers },
      { to: '/institute/courses', label: 'Courses', icon: BookOpen },
      { to: '/profile', label: 'Institute Profile', icon: User }
    ]
  },
  FACULTY: {
    label: 'Faculty Portal',
    gradient: 'linear-gradient(135deg, #6366f1, #a78bfa)',
    accent: '#6366f1',
    lightBg: '#eef2ff',
    links: [
      { to: '/faculty/dashboard', label: 'Faculty Dashboard', icon: LayoutDashboard },
      { to: '/faculty/questions', label: 'Question Bank', icon: HelpCircle },
      { to: '/faculty/tests/create', label: 'Create Test Wizard', icon: FileText },
      { to: '/faculty/tests', label: 'My Examinations', icon: ClipboardList },
      { to: '/faculty/proctoring', label: 'Live Proctoring Grid', icon: Video },
      { to: '/faculty/results', label: 'Evaluation & Results', icon: Award },
      { to: '/profile', label: 'Faculty Profile', icon: User }
    ]
  },
  STUDENT: {
    label: 'Student Portal',
    gradient: 'linear-gradient(135deg, #6366f1, #10b981)',
    accent: '#6366f1',
    lightBg: '#eef2ff',
    links: [
      { to: '/student/dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
      { to: '/student/tests', label: 'Upcoming Tests', icon: FileText },
      { to: '/student/results', label: 'Exam Results', icon: Award },
      { to: '/student/certificates', label: 'My Certificates', icon: Medal },
      { to: '/profile', label: 'My Profile', icon: User }
    ]
  }
};

const Sidebar = () => {
  const { role, user } = useContext(AuthContext);
  const config = roleConfig[role] || roleConfig.STUDENT;
  const links = config.links;

  const roleInitial = role ? role.charAt(0) : 'U';

  return (
    <aside className="sidebar" style={{
      display: 'flex',
      flexDirection: 'column',
      background: '#ffffff',
      borderRight: '1px solid #e2e8f0',
      width: '240px',
      minHeight: '100vh',
      boxShadow: '2px 0 16px rgba(0,0,0,0.04)'
    }}>

      {/* ── Brand Header ─────────────────────────────────────── */}
      <div style={{
        padding: '1.5rem 1.25rem 1.25rem',
        borderBottom: '1px solid #f1f5f9'
      }}>
        {/* Logo row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.9rem' }}>
          <div style={{
            width: 38, height: 38, borderRadius: '10px',
            background: config.gradient,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 4px 12px rgba(99,102,241,0.3)`
          }}>
            <Shield size={20} color="#ffffff" />
          </div>
          <div>
            <div style={{ fontSize: '1.15rem', fontWeight: '800', letterSpacing: '-0.02em', color: '#0f172a' }}>
              Exam<span style={{ color: '#6366f1' }}>Shield</span>
            </div>
          </div>
        </div>

        {/* Role badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          background: config.lightBg,
          border: `1px solid ${config.accent}33`,
          borderRadius: '6px',
          padding: '0.3rem 0.75rem',
          fontSize: '0.7rem',
          fontWeight: '700',
          color: config.accent,
          textTransform: 'uppercase',
          letterSpacing: '0.06em'
        }}>
          <div style={{
            width: 6, height: 6, borderRadius: '50%',
            background: config.accent
          }} />
          {config.label}
        </div>
      </div>

      {/* ── Navigation Links ─────────────────────────────────── */}
      <nav style={{ padding: '1rem 0.85rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>

        {/* Section label */}
        <div style={{
          fontSize: '0.65rem', fontWeight: '700', color: '#94a3b8',
          textTransform: 'uppercase', letterSpacing: '0.08em',
          padding: '0 0.5rem', marginBottom: '0.35rem'
        }}>
          Navigation
        </div>

        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.65rem 0.85rem',
                borderRadius: '10px',
                color: isActive ? '#ffffff' : '#475569',
                background: isActive
                  ? config.gradient
                  : 'transparent',
                fontWeight: isActive ? '700' : '500',
                fontSize: '0.875rem',
                textDecoration: 'none',
                transition: 'all 0.18s ease',
                boxShadow: isActive ? `0 4px 14px rgba(99,102,241,0.25)` : 'none'
              })}
            >
              {({ isActive }) => (
                <>
                  <div style={{
                    width: 30, height: 30, borderRadius: '8px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isActive ? 'rgba(255,255,255,0.2)' : config.lightBg,
                    flexShrink: 0,
                    transition: 'background 0.18s ease'
                  }}>
                    <Icon size={15} color={isActive ? '#ffffff' : config.accent} />
                  </div>
                  <span>{link.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* ── User Profile Footer ───────────────────────────────── */}
      {user && (
        <NavLink
          to="/profile"
          style={{
            padding: '1rem 1.25rem',
            borderTop: '1px solid #f1f5f9',
            background: '#fafafa',
            textDecoration: 'none',
            display: 'block'
          }}
          title="Click to view & edit profile"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {/* Avatar */}
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: config.gradient,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#ffffff', fontWeight: '800', fontSize: '0.95rem',
              flexShrink: 0, boxShadow: '0 2px 8px rgba(99,102,241,0.3)',
              overflow: 'hidden'
            }}>
              {user.profilePhotoUrl ? (
                <img src={user.profilePhotoUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                user.name ? user.name.charAt(0).toUpperCase() : roleInitial
              )}
            </div>

            {/* Name & email */}
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{
                fontSize: '0.825rem', fontWeight: '700', color: '#0f172a',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
              }}>
                {user.name || 'Portal User'}
              </div>
              <div style={{
                fontSize: '0.7rem', color: '#94a3b8',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
              }}>
                {user.email}
              </div>
            </div>
          </div>

          {/* Online status pill */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.35rem',
            marginTop: '0.65rem',
            background: 'rgba(16,185,129,0.08)',
            border: '1px solid rgba(16,185,129,0.25)',
            borderRadius: '6px', padding: '0.25rem 0.6rem'
          }}>
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981' }} />
            <span style={{ fontSize: '0.675rem', fontWeight: '700', color: '#059669' }}>
              Secure Session Active
            </span>
          </div>
        </NavLink>
      )}

    </aside>
  );
};

export default Sidebar;
