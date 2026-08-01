import React, { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { Shield, Key, Mail, Lock, ArrowRight } from 'lucide-react';
import BrandLogo from '../../components/layout/BrandLogo';

const LoginPage = () => {
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, adminLogin } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (isAdminMode) {
        const user = await adminLogin(adminKey);
        navigate('/admin/dashboard');
      } else {
        const user = await login(email, password);
        if (user.role === 'STUDENT') navigate('/student/dashboard');
        else if (user.role === 'FACULTY') navigate('/faculty/dashboard');
        else if (user.role === 'INSTITUTE') navigate('/institute/dashboard');
        else navigate('/admin/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
      padding: '1.5rem'
    }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '460px', padding: '2.5rem', background: '#ffffff', boxShadow: '0 10px 40px rgba(0, 0, 0, 0.08)' }}>
        
        {/* Header Branding */}
        <div style={{ textAlign: 'center', marginBottom: '2rem', display: 'flex', justifyContent: 'center' }}>
          <BrandLogo subtitle={isAdminMode ? "SYSTEM ADMINISTRATOR PORTAL" : "SECURE ONLINE EXAMINATION PLATFORM"} size="large" />
        </div>

        {/* Error Alert */}
        {error && (
          <div style={{
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(225, 29, 72, 0.1)',
            border: '1px solid rgba(225, 29, 72, 0.3)',
            color: 'var(--accent-rose)',
            fontSize: '0.85rem',
            marginBottom: '1.5rem',
            fontWeight: '600'
          }}>
            {error}
          </div>
        )}



        <form onSubmit={handleLogin}>
          {!isAdminMode ? (
            <>
              <div className="form-group">
                <label className="form-label">Email Address / Student ID / Username</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '2.75rem' }}
                    placeholder="student@git.edu or STU-2026-0001"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    className="form-input"
                    style={{ paddingLeft: '2.75rem' }}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="form-group">
              <label className="form-label">12-Digit Admin Login Key</label>
              <div style={{ position: 'relative' }}>
                <Key size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--accent-amber)' }} />
                <input
                  type="password"
                  className="form-input"
                  style={{ paddingLeft: '2.75rem', fontFamily: 'var(--font-code)', letterSpacing: '0.2em' }}
                  placeholder="123456789012"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  maxLength={12}
                  required
                />
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem', display: 'block' }}>
                Server-validated security key for Super Admin authorization.
              </span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', marginTop: '0.5rem', fontSize: '1rem' }}
          >
            {submitting ? 'Authenticating...' : (
              <>
                {isAdminMode ? 'Authenticate Admin Key' : 'Sign In to Dashboard'}
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        {/* Toggle Mode Footer */}
        <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.75rem', textAlign: 'center' }}>
          <button
            onClick={() => { setIsAdminMode(!isAdminMode); setError(''); }}
            style={{
              background: 'transparent',
              border: 'none',
              color: isAdminMode ? 'var(--primary)' : 'var(--accent-amber)',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <Key size={16} />
            {isAdminMode ? 'Switch to Standard Common Login' : 'Admin Login via 12-Digit Secret Key'}
          </button>

          {!isAdminMode && (
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Are you a Student?{' '}
              <Link to="/register/student" style={{ color: 'var(--primary)', fontWeight: '700', textDecoration: 'none' }}>
                Register Account
              </Link>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default LoginPage;
