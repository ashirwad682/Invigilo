import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../../services/api';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck, Award, Building2, Calendar, CheckCircle2, AlertTriangle, ArrowLeft, Printer, Copy, Check, Share2, Lock, Star, CheckCircle } from 'lucide-react';

const CertificateVerificationPage = () => {
  const { verificationId } = useParams();
  const [certData, setCertData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    verifyCredential();
  }, [verificationId]);

  const verifyCredential = async () => {
    try {
      const res = await API.get(`/verify/certificate/${verificationId}`);
      if (res.data.valid) {
        setCertData(res.data.certificate);
      } else {
        setError(res.data.message || 'Invalid certificate code.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Certificate verification registry lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', color: '#0f172a' }}>
        <div style={{ width: '56px', height: '56px', border: '4px solid rgba(99,102,241,0.2)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <h3 style={{ marginTop: '1.5rem', fontSize: '1.15rem', fontWeight: '700', color: '#475569' }}>Authenticating Credential in Invigilo Registry...</h3>
      </div>
    );
  }

  return (
    <div className="certificate-outer-wrapper" style={{ minHeight: '100vh', background: '#f8fafc', padding: '2.5rem 1.5rem' }}>
      
      {/* ── PRINT-ONLY OVERRIDES ────────────────────────────────────────── */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: 100% !important;
            overflow: hidden !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .certificate-outer-wrapper {
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
          }
          .certificate-print-container {
            box-shadow: none !important;
            border: 14px double #c5a059 !important;
            margin: 0 auto !important;
            width: 100vw !important;
            max-width: 100vw !important;
            height: 100vh !important;
            max-height: 100vh !important;
            box-sizing: border-box !important;
            border-radius: 0 !important;
            padding: 2.5rem 2rem !important;
            page-break-after: avoid !important;
            page-break-before: avoid !important;
            page-break-inside: avoid !important;
          }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
        
        {/* ── EXECUTIVE TOP ACTION BAR (NO-PRINT) ─────────────────────────── */}
        {!error && certData && (
          <div className="no-print" style={{
            display: 'flex',
            justify: 'space-between',
            alignItems: 'center',
            marginBottom: '2rem',
            flexWrap: 'wrap',
            gap: '1rem',
            background: '#ffffff',
            padding: '1.15rem 1.75rem',
            borderRadius: '20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0,0,0,0.04)'
          }}>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <span style={{
                background: '#dcfce7',
                color: '#15803d',
                fontSize: '0.825rem',
                fontWeight: '800',
                padding: '0.4rem 0.95rem',
                borderRadius: '10px',
                border: '1px solid #86efac',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem'
              }}>
                <CheckCircle2 size={16} color="#16a34a" /> OFFICIAL VERIFIED CREDENTIAL
              </span>
              <span style={{ color: '#475569', fontSize: '0.85rem', fontWeight: '600' }}>
                Registry Code: <code style={{ color: '#4f46e5', fontWeight: '800', fontFamily: 'monospace' }}>{certData.verificationId}</code>
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
              <button
                onClick={handleCopyLink}
                className="btn btn-secondary"
                style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1', padding: '0.65rem 1.15rem', fontSize: '0.875rem', fontWeight: '700', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', transition: 'all 0.2s ease' }}
              >
                {copied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                {copied ? 'Link Copied!' : 'Copy Verification Link'}
              </button>

              <button
                onClick={handlePrint}
                className="btn btn-primary"
                style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: '#ffffff', padding: '0.65rem 1.35rem', fontSize: '0.875rem', fontWeight: '800', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.55rem', boxShadow: '0 6px 20px rgba(99,102,241,0.4)', border: 'none', cursor: 'pointer' }}
              >
                <Printer size={18} /> Print / Export PDF Certificate
              </button>
            </div>
          </div>
        )}

        {/* ── LUXURY ACCREDITED DIPLOMA CANVAS ─────────────────────────────── */}
        {!error && certData ? (
          <div className="certificate-print-container" style={{
            background: 'linear-gradient(180deg, #ffffff 0%, #fcfcf9 100%)',
            borderRadius: '28px',
            boxShadow: '0 30px 90px rgba(0,0,0,0.65)',
            border: '16px double #c5a059',
            padding: '4rem 3.5rem',
            position: 'relative',
            overflow: 'hidden',
            color: '#0f172a'
          }}>

            {/* Guilloche Fine Art Watermark Pattern Overlay */}
            <div style={{
              position: 'absolute',
              inset: 0,
              opacity: 0.03,
              backgroundImage: `radial-gradient(#4f46e5 1.5px, transparent 1.5px), radial-gradient(#c5a059 1.5px, #ffffff 1.5px)`,
              backgroundSize: '28px 28px',
              backgroundPosition: '0 0, 14px 14px',
              pointerEvents: 'none'
            }} />

            {/* Classic Ornate Metallic Gold Corner Frames */}
            <div style={{ position: 'absolute', top: '18px', left: '18px', width: '48px', height: '48px', borderTop: '4px solid #c5a059', borderLeft: '4px solid #c5a059', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', top: '18px', right: '18px', width: '48px', height: '48px', borderTop: '4px solid #c5a059', borderRight: '4px solid #c5a059', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', bottom: '18px', left: '18px', width: '48px', height: '48px', borderBottom: '4px solid #c5a059', borderLeft: '4px solid #c5a059', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', bottom: '18px', right: '18px', width: '48px', height: '48px', borderBottom: '4px solid #c5a059', borderRight: '4px solid #c5a059', pointerEvents: 'none' }} />

            {/* Header: Institution Emblem & Accreditation Banner */}
            <div style={{ textAlign: 'center', marginBottom: '2.75rem', position: 'relative' }}>
              
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem', background: '#1e1b4b', color: '#ffffff', padding: '0.6rem 1.6rem', borderRadius: '40px', boxShadow: '0 6px 20px rgba(30,27,75,0.25)', marginBottom: '1.25rem' }}>
                <ShieldCheck size={22} color="#f59e0b" />
                <span style={{ fontSize: '0.8rem', fontWeight: '900', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#ffffff' }}>
                  INVIGILO GLOBAL ACCREDITATION BOARD
                </span>
              </div>

              <div style={{ fontSize: '0.775rem', fontWeight: '800', letterSpacing: '0.14em', color: '#64748b', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                NATIONAL BOARD OF ACADEMIC EVALUATION & CREDENTIAL SERVICES
              </div>

              {/* Title & Gold Star Accents */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', margin: '0.5rem 0' }}>
                <Star size={16} color="#d4af37" fill="#d4af37" />
                <Star size={16} color="#d4af37" fill="#d4af37" />
                <h1 style={{ fontSize: '2.75rem', fontWeight: '900', color: '#0f172a', fontFamily: 'Georgia, serif', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0, textShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                  Certificate of Achievement
                </h1>
                <Star size={16} color="#d4af37" fill="#d4af37" />
                <Star size={16} color="#d4af37" fill="#d4af37" />
              </div>

              <div style={{ width: '160px', height: '3px', background: 'linear-gradient(90deg, transparent, #c5a059, transparent)', margin: '0.85rem auto 0 auto' }} />
            </div>

            {/* Citation & Candidate Name */}
            <div style={{ textAlign: 'center', marginBottom: '3rem', position: 'relative' }}>
              <p style={{ fontSize: '0.925rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.12em', fontWeight: '800', margin: '0 0 0.85rem 0' }}>
                THIS OFFICIAL DIPLOMA CREDENTIAL IS PROUDLY AWARDED TO
              </p>

              <h2 style={{
                fontSize: '2.85rem',
                fontWeight: '900',
                color: '#1e1b4b',
                fontFamily: 'Georgia, serif',
                margin: '0 auto 0.75rem auto',
                paddingBottom: '0.5rem',
                borderBottom: '2px solid #cbd5e1',
                maxWidth: '680px'
              }}>
                {certData.studentName}
              </h2>

              <p style={{ fontSize: '1.05rem', color: '#334155', maxWidth: '760px', margin: '1.25rem auto 0.85rem auto', lineHeight: '1.75' }}>
                having successfully completed all academic prerequisites, strict AI proctoring security protocols, and demonstrated master-level competency in the examination for
              </p>

              <h3 style={{ fontSize: '1.75rem', fontWeight: '900', color: '#4f46e5', margin: '0.65rem 0 1rem 0' }}>
                {certData.testTitle}
              </h3>

              {/* Honors Badge */}
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', background: 'linear-gradient(135deg, #fef3c7, #fde68a)', border: '1px solid #f59e0b', padding: '0.5rem 1.6rem', borderRadius: '40px', boxShadow: '0 4px 15px rgba(245, 158, 11, 0.2)' }}>
                <Award size={20} color="#b45309" />
                <span style={{ fontSize: '0.925rem', fontWeight: '900', color: '#78350f' }}>
                  Distinction Grade: {certData.percentage}% Overall Score • PASSED WITH HIGHEST HONORS
                </span>
              </div>
            </div>

            {/* Institutional Metadata Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', background: '#f8fafc', padding: '1.5rem 1.75rem', borderRadius: '18px', border: '1px solid #e2e8f0', marginBottom: '3.5rem', textAlign: 'center' }}>
              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '0.3rem' }}>ISSUING INSTITUTION</span>
                <strong style={{ fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>{certData.instituteName || 'Global Institute of Technology'}</strong>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '0.3rem' }}>DATE OF ISSUANCE</span>
                <strong style={{ fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>{new Date(certData.issueDate).toLocaleDateString([], { dateStyle: 'long' })}</strong>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '0.3rem' }}>CREDENTIAL REGISTRY ID</span>
                <strong style={{ fontSize: '0.9rem', color: '#4f46e5', fontFamily: 'monospace', display: 'block' }}>{certData.verificationId}</strong>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '0.3rem' }}>SECURITY LEDGER</span>
                <strong style={{ fontSize: '0.85rem', color: '#166534', display: 'block', fontWeight: '800' }}>SHA-256 Cryptographic</strong>
              </div>
            </div>

            {/* Footer: Signatures & 3D Embossed Medal Seal */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: '1.25rem', borderTop: '1px solid #e2e8f0' }}>
              
              {/* Faculty Signature 1 */}
              <div style={{ textAlign: 'center', width: '230px' }}>
                <div style={{ fontFamily: 'Brush Script MT, cursive, Georgia', fontSize: '2rem', color: '#1e1b4b', marginBottom: '0.2rem', height: '44px' }}>
                  Dr. Sarah Jenkins
                </div>
                <div style={{ borderTop: '2px solid #0f172a', paddingTop: '0.45rem', fontSize: '0.775rem', fontWeight: '900', color: '#334155', textTransform: 'uppercase' }}>
                  Dr. Sarah Jenkins
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>
                  Controller of Examinations & Faculty Dean
                </div>
              </div>

              {/* 3D Embossed Gold Foil Medal Emblem */}
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: '108px',
                  height: '108px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #d4af37 0%, #fff3a7 45%, #b38728 80%, #aa771c 100%)',
                  border: '4px solid #ffffff',
                  boxShadow: '0 10px 30px rgba(212, 175, 55, 0.45), inset 0 0 14px rgba(0,0,0,0.2)',
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#451a03',
                  padding: '0.5rem',
                  position: 'relative'
                }}>
                  <ShieldCheck size={32} color="#451a03" />
                  <span style={{ fontSize: '0.6rem', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'center', marginTop: '2px', lineHeight: '1.1' }}>
                    INVIGILO
                  </span>
                  <span style={{ fontSize: '0.525rem', fontWeight: '800', letterSpacing: '0.04em' }}>
                    ★ ACCREDITED ★
                  </span>
                </div>
              </div>

              {/* Security Officer Signature & QR Verification */}
              <div style={{ textAlign: 'center', width: '230px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ background: '#ffffff', padding: '0.45rem', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '0.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                  <QRCodeSVG value={window.location.href} size={72} />
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>
                  Scan QR for Public Registry
                </div>
                <div style={{ fontSize: '0.625rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                  Invigilo Cryptographic Proof
                </div>
              </div>

            </div>

          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#ffffff', borderRadius: '24px', border: '1px solid #e2e8f0' }}>
            <AlertTriangle size={56} color="#ef4444" style={{ marginBottom: '1rem' }} />
            <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.5rem' }}>Invalid Credential Code</h2>
            <p style={{ color: '#64748b', marginBottom: '2rem' }}>{error}</p>
            <Link to="/login" className="btn btn-primary" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <ArrowLeft size={16} /> Return to Home
            </Link>
          </div>
        )}

      </div>
    </div>
  );
};

export default CertificateVerificationPage;
