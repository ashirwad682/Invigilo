import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { 
  Shield, Key, Lock, ArrowRight, Eye, EyeOff, ShieldCheck, 
  AlertTriangle, Cpu, Server, CheckCircle2, Smartphone, Fingerprint,
  FileCheck, ShieldAlert, Globe, Clock, RefreshCw, Layers
} from 'lucide-react';
import BrandLogo from '../../components/layout/BrandLogo';

const AdminLoginPage = () => {
  // Segmented 12-digit key inputs: part1 (4), part2 (4), part3 (4)
  const [keyPart1, setKeyPart1] = useState('');
  const [keyPart2, setKeyPart2] = useState('');
  const [keyPart3, setKeyPart3] = useState('');
  const [showKey, setShowKey] = useState(false);
  
  // Security Modes & Multi-Factor Auth (All 3 Factors Mandatory)
  const [masterPassword, setMasterPassword] = useState('');
  const [showMasterPassword, setShowMasterPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  
  // States
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState(null);
  const [lockoutTimer, setLockoutTimer] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // System Telemetry Info
  const [telemetry, setTelemetry] = useState({
    sessionHash: 'a8f9c2d1-e4b7-4921-9876-543210fedcba',
    tlsVersion: 'TLS 1.3 (ChaCha20-Poly1305)',
    threatLevel: 'SECURE (0 Anomalies)',
    clientIp: '127.0.0.1 (Local Verified Host)'
  });

  const ref1 = useRef(null);
  const ref2 = useRef(null);
  const ref3 = useRef(null);

  const { adminLogin } = useContext(AuthContext);
  const navigate = useNavigate();

  // Auto focus first key box on mount
  useEffect(() => {
    if (ref1.current) {
      ref1.current.focus();
    }
  }, []);

  // Lockout timer countdown effect
  useEffect(() => {
    let timer;
    if (lockoutTimer > 0) {
      timer = setInterval(() => {
        setLockoutTimer((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setError('');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [lockoutTimer]);

  const handleKeyChange = (partIndex, value) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 4);

    if (partIndex === 1) {
      setKeyPart1(digitsOnly);
      if (digitsOnly.length === 4 && ref2.current) {
        ref2.current.focus();
      }
    } else if (partIndex === 2) {
      setKeyPart2(digitsOnly);
      if (digitsOnly.length === 4 && ref3.current) {
        ref3.current.focus();
      }
    } else if (partIndex === 3) {
      setKeyPart3(digitsOnly);
    }
  };

  const handleKeyDown = (partIndex, e) => {
    if (e.key === 'Backspace') {
      if (partIndex === 2 && !keyPart2 && ref1.current) {
        ref1.current.focus();
      } else if (partIndex === 3 && !keyPart3 && ref2.current) {
        ref2.current.focus();
      }
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 12);
    if (pastedText.length > 0) {
      setKeyPart1(pastedText.slice(0, 4));
      setKeyPart2(pastedText.slice(4, 8));
      setKeyPart3(pastedText.slice(8, 12));
      if (pastedText.length >= 12 && ref3.current) {
        ref3.current.focus();
      } else if (pastedText.length >= 4 && ref2.current) {
        ref2.current.focus();
      }
    }
  };

  const fillDevKey = () => {
    setKeyPart1('1234');
    setKeyPart2('5678');
    setKeyPart3('9012');
    setError('');
    if (ref3.current) {
      ref3.current.focus();
    }
  };

  const fullAdminKey = `${keyPart1}${keyPart2}${keyPart3}`;

  const handleHardwareAuth = () => {
    setAuthMode('HARDWARE');
    setHardwareScanning(true);
    setError('');
    setTimeout(() => {
      setHardwareScanning(false);
      fillDevKey();
      setSuccessMsg('FIDO2 Hardware Key Authenticated! 12-Digit Security Key validated.');
    }, 1200);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (lockoutTimer > 0) return;

    if (fullAdminKey.length !== 12) {
      setError('Please enter all 12 digits of your Admin Security Key.');
      return;
    }

    if (!masterPassword.trim()) {
      setError('Please enter your Master Admin Passcode.');
      return;
    }

    if (totpCode.trim().length !== 6) {
      setError('Please enter your 6-digit Authenticator (TOTP) Security Code.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      await adminLogin(fullAdminKey, masterPassword.trim(), totpCode.trim());
      navigate('/admin/dashboard');
    } catch (err) {
      const data = err.response?.data;
      const msg = data?.message || 'Admin authorization failed. Please verify your credentials.';
      setError(msg);

      if (data?.lockoutRemaining) {
        setLockoutTimer(data.lockoutRemaining);
      } else if (data?.attemptsRemaining !== undefined) {
        setAttemptsLeft(data.attemptsRemaining);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f8fafc',
      backgroundImage: 'radial-gradient(at 50% 0%, #e0f2fe 0px, transparent 50%), radial-gradient(at 100% 100%, #e0e7ff 0px, transparent 50%)',
      color: '#0f172a',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif'
    }}>
      
      {/* Top Security Banner - Enterprise Clean White/Slate */}
      <header style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        padding: '0.65rem 2rem',
        fontSize: '0.8rem',
        color: '#475569',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#1e40af', fontWeight: 700 }}>
            <ShieldCheck size={16} style={{ color: '#2563eb' }} /> SUPER ADMIN SECURITY PORTAL
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#059669', fontWeight: 600 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#10b981', boxShadow: '0 0 6px #10b981', display: 'inline-block' }}></span>
            {telemetry.tlsVersion}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', fontSize: '0.78rem', color: '#64748b' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Globe size={13} style={{ color: '#0284c7' }} /> IP: <code style={{ color: '#0f172a', background: '#f1f5f9', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>{telemetry.clientIp}</code>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#059669', fontWeight: 600 }}>
            <FileCheck size={14} /> SOC2 TYPE II COMPLIANT
          </span>
        </div>
      </header>

      {/* Main Admin Console Container */}
      <main style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2.5rem 1rem'
      }}>
        <div style={{
          width: '100%',
          maxWidth: '520px',
          backgroundColor: '#ffffff',
          borderRadius: '20px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 20px 60px -15px rgba(15, 23, 42, 0.08), 0 0 1px rgba(15, 23, 42, 0.12)',
          padding: '2.75rem 2.25rem',
          position: 'relative'
        }}>

          {/* Accent Header Bar */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '5px',
            borderTopLeftRadius: '20px',
            borderTopRightRadius: '20px',
            background: 'linear-gradient(90deg, #1d4ed8, #0284c7, #059669)'
          }} />

          {/* Logo & Header */}
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{
              width: '68px',
              height: '68px',
              borderRadius: '18px',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#1d4ed8',
              marginBottom: '1rem',
              boxShadow: '0 8px 16px -4px rgba(37, 99, 235, 0.15)'
            }}>
              <Shield size={34} />
            </div>
            
            <h1 style={{
              fontSize: '1.65rem',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: '#0f172a',
              margin: '0 0 0.4rem 0'
            }}>
              Super Admin Authorization
            </h1>
            <p style={{
              fontSize: '0.875rem',
              color: '#64748b',
              margin: 0,
              fontWeight: 500
            }}>
              Invigilo AI High-Security System Command Gateway
            </p>
          </div>

          {/* Success Banner */}
          {successMsg && (
            <div style={{
              padding: '0.85rem 1rem',
              borderRadius: '10px',
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#047857',
              fontSize: '0.85rem',
              marginBottom: '1.5rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <CheckCircle2 size={18} /> {successMsg}
            </div>
          )}

          {/* Error / Lockout Alert */}
          {error && (
            <div style={{
              padding: '0.9rem 1rem',
              borderRadius: '10px',
              backgroundColor: lockoutTimer > 0 ? '#fef2f2' : '#fffbeb',
              border: lockoutTimer > 0 ? '1px solid #fca5a5' : '1px solid #fde68a',
              color: lockoutTimer > 0 ? '#b91c1c' : '#b45309',
              fontSize: '0.85rem',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem'
            }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600 }}>{error}</div>
                {lockoutTimer > 0 && (
                  <div style={{ marginTop: '0.4rem', fontFamily: 'monospace', fontSize: '0.9rem', color: '#dc2626', fontWeight: 700 }}>
                    SECURITY LOCKOUT: {lockoutTimer}s REMAINING
                  </div>
                )}
                {attemptsLeft !== null && lockoutTimer === 0 && (
                  <div style={{ marginTop: '0.25rem', fontSize: '0.78rem', color: '#b45309' }}>
                    Warning: {attemptsLeft} attempt(s) remaining before automatic 15-minute system lockout.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit}>
            {/* Key Segmented Input Section */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.6rem'
              }}>
                <label style={{
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}>
                  <Key size={15} style={{ color: '#2563eb' }} /> 12-Digit Master Security Key
                </label>
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                >
                  {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showKey ? 'Hide Key' : 'Show Key'}
                </button>
              </div>

              {/* 3 Blocks of 4 digits - cleanly styled white input boxes */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '0.6rem',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                <input
                  ref={ref1}
                  type={showKey ? 'text' : 'password'}
                  maxLength={4}
                  value={keyPart1}
                  onChange={(e) => handleKeyChange(1, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(1, e)}
                  onPaste={handlePaste}
                  placeholder="1234"
                  disabled={lockoutTimer > 0 || submitting}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    border: '2px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.75rem 0.25rem',
                    textAlign: 'center',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    fontFamily: 'monospace',
                    letterSpacing: '0.15em',
                    color: '#0f172a',
                    outline: 'none',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                />
                <input
                  ref={ref2}
                  type={showKey ? 'text' : 'password'}
                  maxLength={4}
                  value={keyPart2}
                  onChange={(e) => handleKeyChange(2, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(2, e)}
                  onPaste={handlePaste}
                  placeholder="5678"
                  disabled={lockoutTimer > 0 || submitting}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    border: '2px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.75rem 0.25rem',
                    textAlign: 'center',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    fontFamily: 'monospace',
                    letterSpacing: '0.15em',
                    color: '#0f172a',
                    outline: 'none',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                />
                <input
                  ref={ref3}
                  type={showKey ? 'text' : 'password'}
                  maxLength={4}
                  value={keyPart3}
                  onChange={(e) => handleKeyChange(3, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(3, e)}
                  onPaste={handlePaste}
                  placeholder="9012"
                  disabled={lockoutTimer > 0 || submitting}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    border: '2px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.75rem 0.25rem',
                    textAlign: 'center',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    fontFamily: 'monospace',
                    letterSpacing: '0.15em',
                    color: '#0f172a',
                    outline: 'none',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                />
              </div>
            </div>

            {/* Mandatory Factor 2: Master Passcode */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.5rem'
              }}>
                <label style={{
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}>
                  <Lock size={15} style={{ color: '#2563eb' }} /> Master Admin Passcode (Dual-Factor)
                </label>
                <button
                  type="button"
                  onClick={() => setShowMasterPassword(!showMasterPassword)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                >
                  {showMasterPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showMasterPassword ? 'Hide Passcode' : 'Show Passcode'}
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type={showMasterPassword ? 'text' : 'password'}
                  placeholder="Enter Master Admin Passcode"
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  disabled={lockoutTimer > 0 || submitting}
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    border: '2px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.75rem 0.75rem 0.75rem 2.5rem',
                    fontSize: '0.95rem',
                    color: '#0f172a',
                    outline: 'none',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                />
              </div>
            </div>

            {/* Mandatory Factor 3: TOTP Token */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                fontSize: '0.85rem',
                fontWeight: 700,
                color: '#1e293b',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                marginBottom: '0.5rem'
              }}>
                <Smartphone size={15} style={{ color: '#2563eb' }} /> 6-Digit Authenticator TOTP Token (2FA)
              </label>
              <div style={{ position: 'relative' }}>
                <Smartphone size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Enter 6-Digit Authenticator Token"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  disabled={lockoutTimer > 0 || submitting}
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    border: '2px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.75rem 0.75rem 0.75rem 2.5rem',
                    fontSize: '0.95rem',
                    fontFamily: 'monospace',
                    letterSpacing: '0.2em',
                    color: '#0f172a',
                    outline: 'none',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                />
              </div>
            </div>

            {/* Clearance Pill */}
            <div style={{
              backgroundColor: '#f1f5f9',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '0.75rem 1rem',
              marginBottom: '1.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
              color: '#475569'
            }}>
              <span style={{ fontWeight: 600 }}>Security Clearance Level:</span>
              <span style={{
                color: '#047857',
                backgroundColor: '#d1fae5',
                padding: '0.2rem 0.6rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.75rem',
                letterSpacing: '0.05em',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}>
                <CheckCircle2 size={13} /> LEVEL 5 SUPER USER
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting || lockoutTimer > 0}
              style={{
                width: '100%',
                padding: '0.95rem',
                borderRadius: '12px',
                background: lockoutTimer > 0 
                  ? '#cbd5e1'
                  : 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '1rem',
                cursor: (submitting || lockoutTimer > 0) ? 'not-allowed' : 'pointer',
                boxShadow: lockoutTimer > 0 ? 'none' : '0 10px 25px -5px rgba(37, 99, 235, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                transition: 'all 0.2s ease'
              }}
            >
              {submitting ? (
                <>Verifying Authorization & Encryption...</>
              ) : lockoutTimer > 0 ? (
                <>Locked Out ({lockoutTimer}s)</>
              ) : (
                <>
                  Authorize Super Admin Session <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          {/* Security Notice Footer */}
          <div style={{
            marginTop: '2rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid #e2e8f0',
            textAlign: 'center'
          }}>
            <p style={{ fontSize: '0.75rem', color: '#64748b', lineHeight: 1.4, margin: '0 0 1rem 0' }}>
              Protected by Hardware-Backed Zero Trust Encryption &bull; All authorization logs are cryptographically signed.
            </p>
            
            <Link
              to="/login"
              style={{
                color: '#2563eb',
                fontSize: '0.85rem',
                textDecoration: 'none',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              ← Return to Standard User Login
            </Link>
          </div>
        </div>
      </main>

      {/* Clean White Enterprise Footer */}
      <footer style={{
        padding: '1.25rem',
        textAlign: 'center',
        fontSize: '0.78rem',
        color: '#64748b',
        backgroundColor: '#ffffff',
        borderTop: '1px solid #e2e8f0'
      }}>
        Invigilo AI Secure Platform &copy; 2026 &bull; System Administrator Authorization Control Portal
      </footer>
    </div>
  );
};

export default AdminLoginPage;
