import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Plus,
  HelpCircle,
  Users,
  Video,
  Film,
  Award,
  ShieldCheck,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Settings,
  Bell
} from 'lucide-react';

import BrandLogo from './BrandLogo';

const navItems = [
  { to: '/faculty/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/faculty/tests', label: 'Authored Exams', icon: FileText },
  { to: '/faculty/tests/create', label: 'Create New Exam', icon: Plus },
  { to: '/faculty/questions', label: 'Question Bank', icon: HelpCircle },
  { to: '/faculty/attempts', label: 'Student Attempts', icon: Users },
  { to: '/faculty/proctoring', label: 'Live Proctoring', icon: Video },
  { to: '/faculty/recordings', label: 'Exam Recordings', icon: Film },
  { to: '/faculty/results', label: 'Results & Reports', icon: Award },
  { to: '/faculty/certificates', label: 'Certificate Approvals', icon: CheckSquare },
  { to: '/profile', label: 'Profile & Settings', icon: Settings }
];

const FacultySidebar = () => {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  return (
    <aside style={{
      width: collapsed ? '72px' : '250px',
      background: '#0f172a',
      color: '#f8fafc',
      transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
      display: 'flex',
      flexDirection: 'column',
      minHeight: '100vh',
      position: 'sticky',
      top: 0,
      zIndex: 40,
      borderRight: '1px solid #1e293b',
      boxShadow: '4px 0 24px rgba(0,0,0,0.12)'
    }}>
      {/* Brand Header */}
      <div style={{
        padding: '1.25rem 1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'space-between',
        borderBottom: '1px solid #1e293b'
      }}>
        {!collapsed && (
          <BrandLogo dark={true} subtitle="FACULTY CONTROL" size="small" />
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          style={{
            background: '#1e293b',
            border: 'none',
            color: '#94a3b8',
            borderRadius: '6px',
            width: 28,
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'color 0.2s ease'
          }}
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Navigation Menu Links */}
      <nav style={{ padding: '1rem 0.5rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to || (item.to !== '/faculty/dashboard' && item.to !== '/profile' && location.pathname.startsWith(item.to));

          return (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? item.label : undefined}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: collapsed ? '0.75rem' : '0.65rem 0.85rem',
                justifyContent: collapsed ? 'center' : 'flex-start',
                borderRadius: '8px',
                color: isActive ? '#ffffff' : '#94a3b8',
                background: isActive ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' : 'transparent',
                textDecoration: 'none',
                fontSize: '0.825rem',
                fontWeight: isActive ? '700' : '600',
                transition: 'all 0.18s ease',
                boxShadow: isActive ? '0 4px 14px rgba(99,102,241,0.3)' : 'none'
              }}
            >
              <Icon size={18} color={isActive ? '#ffffff' : '#818cf8'} />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Info */}
      {!collapsed && (
        <div style={{ padding: '1rem', borderTop: '1px solid #1e293b', fontSize: '0.7rem', color: '#64748b', textAlign: 'center' }}>
          <div>Invigilo Security v1.0</div>
          <div style={{ fontSize: '0.625rem', color: '#10b981', marginTop: '0.15rem' }}>● Real-Time Engine Active</div>
        </div>
      )}
    </aside>
  );
};

export default FacultySidebar;
