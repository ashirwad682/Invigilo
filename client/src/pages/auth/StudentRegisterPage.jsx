import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import API from '../../services/api';
import {
  Shield, User, Mail, Lock, Phone, GraduationCap, Building2,
  BookOpen, Layers, ArrowRight, ArrowLeft, ShieldCheck, Info,
  CheckCircle2, Eye, EyeOff, Hash, Calendar, Award, Sparkles, Check,
  MessageSquare, RefreshCw, Send, AlertCircle
} from 'lucide-react';

const DEGREE_DEPARTMENT_MAP = {
  'B.Tech - Bachelor of Technology (4-Year)': [
    'Computer Science & Engineering',
    'CSE - Artificial Intelligence & Machine Learning',
    'CSE - Data Science & Analytics',
    'CSE - Cyber Security & Forensics',
    'Information Technology',
    'Electronics & Communication Engineering',
    'Electrical & Electronics Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Aerospace Engineering'
  ],
  'B.E. - Bachelor of Engineering (4-Year)': [
    'Computer Science & Engineering',
    'Information Technology',
    'Electronics & Communication Engineering',
    'Electrical Engineering',
    'Mechanical Engineering',
    'Civil Engineering'
  ],
  'B.C.A. - Bachelor of Computer Applications (3-Year)': [
    'Computer Applications',
    'Software Development & Web Technologies',
    'Cloud Computing & Information Security',
    'Data Analytics & Artificial Intelligence'
  ],
  'B.Sc - Bachelor of Science (3/4-Year)': [
    'Computer Science',
    'Information Technology',
    'Data Science & Mathematics',
    'Physics & Electronics',
    'Biotechnology & Bioinformatics'
  ],
  'B.B.A. - Bachelor of Business Administration (3-Year)': [
    'Business Administration & Management',
    'Financial Technology (FinTech)',
    'Digital Marketing & E-Commerce',
    'Business Analytics'
  ],
  'B.Com - Bachelor of Commerce (3-Year)': [
    'Commerce & Finance',
    'Accounting & Auditing',
    'Banking & Insurance'
  ]
};

const BATCH_OPTIONS_MAP = {
  4: [
    '2026 - 2030 (Batch 2026)',
    '2025 - 2029 (Batch 2025)',
    '2024 - 2028 (Batch 2024)',
    '2023 - 2027 (Batch 2023)',
    '2022 - 2026 (Batch 2022)'
  ],
  3: [
    '2026 - 2029 (Batch 2026)',
    '2025 - 2028 (Batch 2025)',
    '2024 - 2027 (Batch 2024)',
    '2023 - 2026 (Batch 2023)'
  ]
};

const StudentRegisterPage = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const defaultFallbackInstitute = { _id: 'default_inst', instituteName: 'Global Institute of Technology', instituteCode: 'GIT' };
  const [institutes, setInstitutes] = useState([defaultFallbackInstitute]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');

  // WhatsApp OTP Verification States
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [whatsappDirectUrl, setWhatsappDirectUrl] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '+91 ',
    enrollmentNumber: '', // University Assigned Registration / Roll Number
    instituteId: 'default_inst',
    course: 'B.Tech - Bachelor of Technology (4-Year)',
    department: 'Computer Science & Engineering',
    academicYear: '2024 - 2028 (Batch 2024)',
    semester: '1',
    section: 'A'
  });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { registerStudent } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    fetchInstitutes();
  }, []);

  // Timer countdown for OTP resend
  useEffect(() => {
    let timer;
    if (resendTimer > 0) {
      timer = setTimeout(() => setResendTimer(prev => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendTimer]);

  const fetchInstitutes = async () => {
    try {
      let res = await API.get('/auth/institutes').catch(() => null);
      if (!res || !res.data?.institutes || res.data.institutes.length === 0) {
        res = await API.get('/admin/institutes').catch(() => null);
      }
      if (res && res.data && res.data.institutes && res.data.institutes.length > 0) {
        setInstitutes(res.data.institutes);
        setFormData(prev => ({ ...prev, instituteId: res.data.institutes[0]._id }));
      } else {
        setInstitutes([defaultFallbackInstitute]);
        setFormData(prev => ({ ...prev, instituteId: 'default_inst' }));
      }
    } catch (err) {
      console.error('Failed to fetch institutes:', err);
      setInstitutes([defaultFallbackInstitute]);
      setFormData(prev => ({ ...prev, instituteId: 'default_inst' }));
    }
  };

  // Determine program duration in years (3 or 4)
  const isFourYearDegree = formData.course.includes('4-Year') || formData.course.includes('B.Tech') || formData.course.includes('B.E.');
  const maxSemesters = isFourYearDegree ? 8 : 6;
  const availableDepartments = DEGREE_DEPARTMENT_MAP[formData.course] || DEGREE_DEPARTMENT_MAP['B.Tech - Bachelor of Technology (4-Year)'];
  const availableBatches = isFourYearDegree ? BATCH_OPTIONS_MAP[4] : BATCH_OPTIONS_MAP[3];

  // Handle Degree Change
  const handleDegreeChange = (newDegree) => {
    const deps = DEGREE_DEPARTMENT_MAP[newDegree] || [];
    const firstDep = deps[0] || 'Computer Science & Engineering';
    const newIsFourYear = newDegree.includes('4-Year') || newDegree.includes('B.Tech') || newDegree.includes('B.E.');
    const defaultBatch = newIsFourYear ? '2024 - 2028 (Batch 2024)' : '2024 - 2027 (Batch 2024)';

    setFormData(prev => ({
      ...prev,
      course: newDegree,
      department: firstDep,
      academicYear: defaultBatch,
      semester: '1'
    }));
  };

  // Trigger WhatsApp OTP Dispatch
  const handleSendWhatsAppOTP = async () => {
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile phone number before requesting WhatsApp OTP.');
      return;
    }

    setError('');
    setSendingOtp(true);
    setOtpMessage('');

    const fullPhone = `${countryCode} ${cleanPhone}`;

    try {
      const res = await API.post('/auth/send-whatsapp-otp', { phone: fullPhone });
      setOtpSent(true);
      if (res.data.whatsappUrl) {
        setWhatsappDirectUrl(res.data.whatsappUrl);
        // Immediately trigger WhatsApp Web / App open for real-time delivery!
        window.open(res.data.whatsappUrl, '_blank');
      }
      setOtpMessage(res.data.message || 'WhatsApp OTP verification code sent to your WhatsApp number!');
      setResendTimer(30);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send WhatsApp OTP. Please check your phone number.');
    } finally {
      setSendingOtp(false);
    }
  };

  // Verify WhatsApp OTP
  const handleVerifyWhatsAppOTP = async () => {
    if (!enteredOtp || enteredOtp.trim().length !== 6) {
      setError('Please enter the 6-digit OTP verification code received on WhatsApp.');
      return;
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const fullPhone = `${countryCode} ${cleanPhone}`;

    setError('');
    setVerifyingOtp(true);

    try {
      const res = await API.post('/auth/verify-whatsapp-otp', { phone: fullPhone, otp: enteredOtp.trim() });
      if (res.data.verified) {
        setOtpVerified(true);
        setOtpSent(false);
        setOtpMessage('Mobile number verified successfully via WhatsApp Gateway!');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired OTP code. Please try again.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Password strength calculation
  const getPasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: '', color: '#cbd5e1' };
    let score = 0;
    if (pass.length >= 8) score += 25;
    if (/[A-Z]/.test(pass)) score += 25;
    if (/[0-9]/.test(pass)) score += 25;
    if (/[^A-Za-z0-9]/.test(pass)) score += 25;

    if (score <= 25) return { score, label: 'Weak', color: '#ef4444' };
    if (score <= 50) return { score, label: 'Fair', color: '#f59e0b' };
    if (score <= 75) return { score, label: 'Good', color: '#3b82f6' };
    return { score, label: 'Strong', color: '#10b981' };
  };

  const passwordStrength = getPasswordStrength(formData.password);

  // Compute Year of Study based on Semester
  const getYearOfStudy = (semStr) => {
    const sem = parseInt(semStr, 10) || 1;
    if (sem <= 2) return { year: '1st Year', title: '1st Year / Freshman (Semester ' + sem + ')' };
    if (sem <= 4) return { year: '2nd Year', title: '2nd Year / Sophomore (Semester ' + sem + ')' };
    if (sem <= 6) return { year: '3rd Year', title: '3rd Year / Junior (Semester ' + sem + ')' };
    return { year: '4th Year', title: '4th Year / Senior (Semester ' + sem + ')' };
  };

  const currentYearInfo = getYearOfStudy(formData.semester);

  // Step Validation
  const validateStep1 = () => {
    if (!formData.name.trim()) {
      setError('Please enter your full name as per university records.');
      return false;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      setError('Please provide a valid university email address.');
      return false;
    }
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile phone number.');
      return false;
    }
    if (!otpVerified) {
      setError('Please complete WhatsApp OTP Phone Verification before proceeding.');
      return false;
    }
    if (!formData.password || formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return false;
    }
    setError('');
    return true;
  };

  const validateStep2 = () => {
    if (!formData.instituteId) {
      setError('Please select your enrolled university / institution.');
      return false;
    }
    if (!formData.course) {
      setError('Please select your Degree Program.');
      return false;
    }
    if (!formData.department) {
      setError('Please select your Academic Department.');
      return false;
    }
    if (!formData.enrollmentNumber.trim()) {
      setError('University Assigned Registration / Roll Number is required.');
      return false;
    }
    const semNum = parseInt(formData.semester, 10);
    if (isNaN(semNum) || semNum < 1 || semNum > maxSemesters) {
      setError(`Semester must be between 1 and ${maxSemesters} for the selected degree program.`);
      return false;
    }
    setError('');
    return true;
  };

  const handleNextStep = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
    }
  };

  const handlePrevStep = () => {
    setError('');
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep1() || !validateStep2()) return;

    setSubmitting(true);
    setError('');

    try {
      await registerStudent(formData);
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to complete candidate registration. Please check your entries.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedInst = institutes.find(i => i._id === formData.instituteId);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(160deg, #f8faff 0%, #f0f4ff 40%, #f5f9ff 100%)',
      padding: '2.5rem 1rem',
      fontFamily: 'var(--font-main)',
      position: 'relative',
      overflow: 'hidden'
    }}>

      {/* Background Decorative Ambient Orbs */}
      <div style={{
        position: 'absolute',
        top: '-5%',
        left: '10%',
        width: '500px',
        height: '500px',
        background: 'radial-gradient(circle, rgba(99, 102, 241, 0.08) 0%, rgba(0,0,0,0) 70%)',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        bottom: '-5%',
        right: '10%',
        width: '500px',
        height: '500px',
        background: 'radial-gradient(circle, rgba(16, 185, 129, 0.07) 0%, rgba(0,0,0,0) 70%)',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        top: '30%',
        right: '5%',
        width: '300px',
        height: '300px',
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.06) 0%, rgba(0,0,0,0) 70%)',
        pointerEvents: 'none'
      }} />

      {/* Main Registration Card Wrapper */}
      <div style={{
        width: '100%',
        maxWidth: '880px',
        background: '#ffffff',
        borderRadius: '24px',
        boxShadow: '0 8px 40px rgba(79, 70, 229, 0.08), 0 2px 12px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(226, 232, 240, 0.8)',
        overflow: 'hidden',
        border: '1px solid #e8ecf4',
        position: 'relative',
        zIndex: 1
      }}>

        {/* Banner Top Header */}
        <div style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
          padding: '2.5rem 2.75rem 2.25rem 2.75rem',
          color: '#ffffff',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.25rem', position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem' }}>
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '16px',
                background: 'rgba(255, 255, 255, 0.12)',
                backdropFilter: 'blur(12px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
              }}>
                <GraduationCap size={34} color="#818cf8" style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.3))' }} />
              </div>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', background: 'rgba(99, 102, 241, 0.35)', border: '1px solid rgba(129, 140, 248, 0.45)', borderRadius: '20px', padding: '0.25rem 0.75rem', fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.4rem', color: '#c7d2fe' }}>
                  <Sparkles size={13} color="#a5b4fc" /> Bachelor Degree Examination Portal
                </div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0, letterSpacing: '-0.025em', color: '#ffffff' }}>
                  Candidate Registration Portal
                </h1>
                <p style={{ fontSize: '0.875rem', color: '#cbd5e1', marginTop: '0.25rem', margin: 0 }}>
                  Bachelor Degree Programs • WhatsApp Security Verification Gateway
                </p>
              </div>
            </div>

            <div style={{
              background: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              borderRadius: '14px',
              padding: '0.6rem 1rem',
              fontSize: '0.775rem',
              fontWeight: '700',
              color: '#6ee7b7',
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem'
            }}>
              <ShieldCheck size={20} color="#34d399" />
              <span>WhatsApp Gateway Active</span>
            </div>
          </div>

          {/* Stepper Navigation Tracker Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem', marginTop: '2.25rem', position: 'relative', zIndex: 1 }}>

            {/* Step 1 Item */}
            <div
              onClick={() => currentStep > 1 && setCurrentStep(1)}
              style={{
                cursor: currentStep > 1 ? 'pointer' : 'default',
                background: currentStep === 1 ? 'rgba(255, 255, 255, 0.22)' : currentStep > 1 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.08)',
                border: currentStep === 1 ? '2px solid #818cf8' : currentStep > 1 ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                padding: '0.75rem 0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                transition: 'all 0.25s ease',
                boxShadow: currentStep === 1 ? '0 4px 15px rgba(99, 102, 241, 0.25)' : 'none'
              }}
            >
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: currentStep > 1 ? '#10b981' : currentStep === 1 ? '#4f46e5' : 'rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: '800',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {currentStep > 1 ? <Check size={16} /> : '1'}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#ffffff', whiteSpace: 'nowrap' }}>Personal & Credentials</div>
                <div style={{ fontSize: '0.7rem', color: '#c7d2fe', fontWeight: '600' }}>WhatsApp OTP Security</div>
              </div>
            </div>

            {/* Step 2 Item */}
            <div
              onClick={() => currentStep > 2 && setCurrentStep(2)}
              style={{
                cursor: currentStep > 2 ? 'pointer' : 'default',
                background: currentStep === 2 ? 'rgba(255, 255, 255, 0.22)' : currentStep > 2 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.08)',
                border: currentStep === 2 ? '2px solid #818cf8' : currentStep > 2 ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                padding: '0.75rem 0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                transition: 'all 0.25s ease',
                boxShadow: currentStep === 2 ? '0 4px 15px rgba(99, 102, 241, 0.25)' : 'none'
              }}
            >
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: currentStep > 2 ? '#10b981' : currentStep === 2 ? '#4f46e5' : 'rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: '800',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {currentStep > 2 ? <Check size={16} /> : '2'}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#ffffff', whiteSpace: 'nowrap' }}>Degree & Department</div>
                <div style={{ fontSize: '0.7rem', color: '#c7d2fe', fontWeight: '600' }}>Academic Program Setup</div>
              </div>
            </div>

            {/* Step 3 Item */}
            <div
              style={{
                background: currentStep === 3 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)',
                border: currentStep === 3 ? '2px solid #818cf8' : '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                padding: '0.75rem 0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                transition: 'all 0.25s ease',
                boxShadow: currentStep === 3 ? '0 4px 15px rgba(99, 102, 241, 0.25)' : 'none'
              }}
            >
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: currentStep === 3 ? '#4f46e5' : 'rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: '800',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                3
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#ffffff', whiteSpace: 'nowrap' }}>Digital Identity Review</div>
                <div style={{ fontSize: '0.7rem', color: '#c7d2fe', fontWeight: '600' }}>Final Submission</div>
              </div>
            </div>

          </div>
        </div>

        {/* Main Content Form */}
        <div style={{ padding: '2.5rem 2.75rem' }}>

          {/* Global Error Banner */}
          {error && (
            <div style={{
              padding: '1rem 1.25rem',
              borderRadius: '14px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: '0.875rem',
              marginBottom: '2rem',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              boxShadow: '0 4px 12px rgba(239, 68, 68, 0.08)'
            }}>
              <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>

            {/* STEP 1: PERSONAL CREDENTIALS & WHATSAPP OTP VERIFICATION */}
            {currentStep === 1 && (
              <div>
                {/* Step 1 Header */}
                <div style={{ marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', marginBottom: '0.4rem' }}>
                    <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #4f46e5, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(79,70,229,0.25)' }}>
                      <User size={20} color="#ffffff" />
                    </div>
                    <div>
                      <h2 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0f172a', margin: 0, letterSpacing: '-0.015em' }}>
                        Personal Credentials & Phone Verification
                      </h2>
                      <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0, marginTop: '0.1rem' }}>
                        Provide your official legal details · WhatsApp OTP verification required
                      </p>
                    </div>
                  </div>
                </div>

                {/* Name + Email Premium Inputs */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem' }}>

                  {/* Full Name Card */}
                  <div style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                      <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <User size={13} color="#7c3aed" />
                      </div>
                      <label style={{ fontSize: '0.825rem', fontWeight: '700', color: '#374151', letterSpacing: '0.01em' }}>
                        Full Legal Name <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        className="form-input"
                        style={{
                          paddingLeft: '1rem',
                          paddingRight: formData.name ? '2.5rem' : '1rem',
                          height: '50px',
                          fontSize: '0.925rem',
                          fontWeight: '600',
                          borderRadius: '12px',
                          border: formData.name ? '1.5px solid #c4b5fd' : '1.5px solid #e2e8f0',
                          background: formData.name ? '#faf5ff' : '#fafafa',
                          color: '#0f172a',
                          transition: 'all 0.2s ease'
                        }}
                        placeholder=" Candidate Name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                      {formData.name && (
                        <CheckCircle2 size={18} color="#7c3aed" style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                      )}
                    </div>
                  </div>

                  {/* University Email Card */}
                  <div style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                      <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Mail size={13} color="#0284c7" />
                      </div>
                      <label style={{ fontSize: '0.825rem', fontWeight: '700', color: '#374151', letterSpacing: '0.01em' }}>
                        Official University Email <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="email"
                        className="form-input"
                        style={{
                          paddingLeft: '1rem',
                          paddingRight: formData.email ? '2.5rem' : '1rem',
                          height: '50px',
                          fontSize: '0.925rem',
                          fontWeight: '600',
                          borderRadius: '12px',
                          border: formData.email ? '1.5px solid #7dd3fc' : '1.5px solid #e2e8f0',
                          background: formData.email ? '#f0f9ff' : '#fafafa',
                          color: '#0f172a',
                          transition: 'all 0.2s ease'
                        }}
                        placeholder="student@university.edu"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        required
                      />
                      {formData.email && formData.email.includes('@') && (
                        <CheckCircle2 size={18} color="#0284c7" style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                      )}
                    </div>
                  </div>

                </div>

                {/* Mobile Phone Input with Professional WhatsApp Verification Gateway Card */}
                <div className="form-group" style={{
                  marginBottom: '1.75rem',
                  background: '#ffffff',
                  padding: '1.5rem',
                  borderRadius: '16px',
                  border: '1.5px solid #e2e8f0',
                  boxShadow: '0 8px 30px rgba(15, 23, 42, 0.04)',
                  position: 'relative'
                }}>

                  {/* Top Status Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#dcfce7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid #86efac'
                      }}>
                        <MessageSquare size={18} color="#16a34a" />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.925rem', margin: 0 }}>
                          WhatsApp Phone Verification Gateway *
                        </label>
                        <div style={{ fontSize: '0.725rem', color: '#64748b' }}>Enter your 10-digit registered mobile number</div>
                      </div>
                    </div>

                    {otpVerified ? (
                      <span style={{ fontSize: '0.775rem', color: '#15803d', fontWeight: '800', background: '#dcfce7', padding: '0.35rem 0.85rem', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #86efac' }}>
                        <CheckCircle2 size={16} color="#16a34a" /> Phone Verified ✓
                      </span>
                    ) : otpSent ? (
                      <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: '700', background: '#f0fdf4', padding: '0.35rem 0.85rem', borderRadius: '20px', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <RefreshCw size={12} className="animate-spin" /> OTP Dispatched to WhatsApp
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: '#b45309', fontWeight: '700', background: '#fef3c7', padding: '0.35rem 0.85rem', borderRadius: '20px', border: '1px solid #fde68a' }}>
                        Verification Required
                      </span>
                    )}
                  </div>

                  {/* Phone & Send Button Input Bar */}
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: otpSent && !otpVerified ? '1.25rem' : '0' }}>

                    {/* Country Code Dropdown */}
                    <select
                      className="form-select"
                      disabled={otpVerified}
                      style={{ width: '115px', height: '48px', fontSize: '0.9rem', fontWeight: '800', flexShrink: 0, paddingLeft: '0.75rem', borderRadius: '12px', background: '#f8fafc' }}
                      value={countryCode}
                      onChange={(e) => {
                        setCountryCode(e.target.value);
                        setFormData(prev => ({ ...prev, phone: `${e.target.value} ${phoneNumber}` }));
                      }}
                    >
                      <option value="+91">🇮🇳 +91</option>
                      <option value="+1">🇺🇸 +1</option>
                      <option value="+44">🇬🇧 +44</option>
                      <option value="+61">🇦🇺 +61</option>
                      <option value="+971">🇦🇪 +971</option>
                      <option value="+65">🇸🇬 +65</option>
                      <option value="+86">🇨🇳 +86</option>
                      <option value="+81">🇯🇵 +81</option>
                    </select>

                    {/* 10-Digit Mobile Input */}
                    <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                      <Phone size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                      <input
                        type="tel"
                        className="form-input"
                        maxLength={10}
                        disabled={otpVerified}
                        style={{ paddingLeft: '2.75rem', height: '48px', fontSize: '0.95rem', fontWeight: '700', letterSpacing: '0.05em', borderRadius: '12px', background: otpVerified ? '#f8fafc' : '#ffffff' }}
                        placeholder="9876543210"
                        value={phoneNumber}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setPhoneNumber(val);
                          setFormData(prev => ({ ...prev, phone: `${countryCode} ${val}` }));
                        }}
                        required
                      />
                    </div>

                    {/* Send / Resend WhatsApp OTP Action Button */}
                    {!otpVerified && (
                      <button
                        type="button"
                        onClick={handleSendWhatsAppOTP}
                        disabled={sendingOtp || phoneNumber.length !== 10 || resendTimer > 0}
                        style={{
                          height: '48px',
                          padding: '0 1.4rem',
                          borderRadius: '12px',
                          background: (phoneNumber.length === 10 && resendTimer === 0) ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#cbd5e1',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: '800',
                          fontSize: '0.875rem',
                          cursor: (phoneNumber.length === 10 && resendTimer === 0) ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          flexShrink: 0,
                          boxShadow: (phoneNumber.length === 10 && resendTimer === 0) ? '0 4px 14px rgba(22, 163, 74, 0.3)' : 'none',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        {sendingOtp ? (
                          <>Sending OTP...</>
                        ) : resendTimer > 0 ? (
                          <>Resend in {resendTimer}s</>
                        ) : otpSent ? (
                          <>
                            <RefreshCw size={16} /> Resend WhatsApp OTP
                          </>
                        ) : (
                          <>
                            <MessageSquare size={18} /> Send WhatsApp OTP
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Active WhatsApp Verification Gateway Panel (Only visible when OTP is active) */}
                  {otpSent && !otpVerified && (
                    <div style={{ background: '#f0fdf4', borderRadius: '14px', padding: '1.25rem', border: '1px solid #bbf7d0' }}>

                      {/* WhatsApp Delivery Action Banner */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '1.15rem' }}>
                        <div style={{ fontSize: '0.825rem', color: '#166534', fontWeight: '600' }}>
                          Security OTP dispatched to <strong>{countryCode} {phoneNumber}</strong>
                        </div>

                        {whatsappDirectUrl && (
                          <a
                            href={whatsappDirectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                              color: '#ffffff',
                              padding: '0.55rem 1.1rem',
                              borderRadius: '20px',
                              textDecoration: 'none',
                              fontWeight: '800',
                              fontSize: '0.8rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)'
                            }}
                          >
                            <MessageSquare size={16} /> Open WhatsApp Chat
                          </a>
                        )}
                      </div>

                      {/* 6-Digit OTP Verification Form Row */}
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
                          <Hash size={20} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#15803d' }} />
                          <input
                            type="text"
                            maxLength={6}
                            className="form-input"
                            style={{ paddingLeft: '2.75rem', height: '48px', fontSize: '1.15rem', fontWeight: '800', letterSpacing: '0.35em', textAlign: 'center', borderRadius: '12px', border: '2px solid #16a34a', background: '#ffffff', color: '#0f172a' }}
                            placeholder="• • • • • •"
                            value={enteredOtp}
                            onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleVerifyWhatsAppOTP}
                          disabled={verifyingOtp || enteredOtp.length !== 6}
                          style={{
                            height: '48px',
                            padding: '0 1.85rem',
                            borderRadius: '12px',
                            background: enteredOtp.length === 6 ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#cbd5e1',
                            color: '#ffffff',
                            border: 'none',
                            fontWeight: '800',
                            fontSize: '0.9rem',
                            cursor: enteredOtp.length === 6 ? 'pointer' : 'not-allowed',
                            boxShadow: enteredOtp.length === 6 ? '0 4px 15px rgba(22, 163, 74, 0.3)' : 'none',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {verifyingOtp ? 'Verifying...' : 'Verify Code'}
                        </button>
                      </div>

                    </div>
                  )}

                  {otpMessage && (
                    <div style={{ fontSize: '0.8rem', color: otpVerified ? '#15803d' : '#4f46e5', fontWeight: '700', marginTop: '0.6rem' }}>
                      {otpMessage}
                    </div>
                  )}

                </div>


                {/* Divider before Password */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div style={{ flex: 1, height: '1px', background: '#f1f5f9' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '20px', padding: '0.3rem 0.85rem' }}>
                    <Lock size={13} color="#94a3b8" />
                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#94a3b8', letterSpacing: '0.03em' }}>Account Security</span>
                  </div>
                  <div style={{ flex: 1, height: '1px', background: '#f1f5f9' }} />
                </div>

                {/* Account Password & Confirm Password */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1rem' }}>

                  {/* Password */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                      <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#fae8ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Lock size={13} color="#a21caf" />
                      </div>
                      <label style={{ fontSize: '0.825rem', fontWeight: '700', color: '#374151', letterSpacing: '0.01em' }}>
                        Account Password <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      {formData.password && (
                        <span style={{ marginLeft: 'auto', fontSize: '0.7rem', fontWeight: '800', color: passwordStrength.color }}>
                          {passwordStrength.label}
                        </span>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-input"
                        style={{
                          paddingLeft: '1rem',
                          paddingRight: '2.75rem',
                          height: '50px',
                          fontSize: '0.925rem',
                          borderRadius: '12px',
                          border: formData.password ? `1.5px solid ${passwordStrength.color}33` : '1.5px solid #e2e8f0',
                          background: formData.password ? '#fdfaff' : '#fafafa',
                          letterSpacing: showPassword ? '0.01em' : '0.15em',
                          color: '#0f172a',
                          transition: 'all 0.2s ease'
                        }}
                        placeholder="Min. 8 characters"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px' }}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {/* Password Strength Bar */}
                    {formData.password && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <div style={{ height: '4px', width: '100%', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${passwordStrength.score}%`, background: passwordStrength.color, borderRadius: '4px', transition: 'all 0.3s ease' }} />
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.3rem' }}>
                          Use uppercase, numbers & symbols for a strong password
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                      <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#fce7f3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ShieldCheck size={13} color="#be185d" />
                      </div>
                      <label style={{ fontSize: '0.825rem', fontWeight: '700', color: '#374151', letterSpacing: '0.01em' }}>
                        Confirm Password <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      {formData.confirmPassword && formData.password === formData.confirmPassword && (
                        <span style={{ marginLeft: 'auto', fontSize: '0.7rem', fontWeight: '800', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                          <Check size={12} color="#16a34a" /> Match
                        </span>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        className="form-input"
                        style={{
                          paddingLeft: '1rem',
                          paddingRight: '2.75rem',
                          height: '50px',
                          fontSize: '0.925rem',
                          borderRadius: '12px',
                          border: formData.confirmPassword
                            ? formData.password === formData.confirmPassword
                              ? '1.5px solid #86efac'
                              : '1.5px solid #fca5a5'
                            : '1.5px solid #e2e8f0',
                          background: formData.confirmPassword
                            ? formData.password === formData.confirmPassword
                              ? '#f0fdf4'
                              : '#fff1f2'
                            : '#fafafa',
                          letterSpacing: showConfirmPassword ? '0.01em' : '0.15em',
                          color: '#0f172a',
                          transition: 'all 0.2s ease'
                        }}
                        placeholder="Re-enter password"
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px' }}
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                      <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.4rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <AlertCircle size={13} /> Passwords do not match
                      </div>
                    )}
                  </div>

                </div>

                {/* Step 1 Action Footer */}
                <div style={{ marginTop: '2.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>

                  {/* Left hint message */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {!otpVerified ? (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        background: '#fff7ed',
                        border: '1px solid #fed7aa',
                        borderRadius: '10px',
                        padding: '0.5rem 0.85rem',
                        fontSize: '0.8rem',
                        color: '#c2410c',
                        fontWeight: '600'
                      }}>
                        <Lock size={14} color="#c2410c" />
                        Verify your WhatsApp number to continue
                      </div>
                    ) : (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        background: '#f0fdf4',
                        border: '1px solid #86efac',
                        borderRadius: '10px',
                        padding: '0.5rem 0.85rem',
                        fontSize: '0.8rem',
                        color: '#15803d',
                        fontWeight: '700'
                      }}>
                        <CheckCircle2 size={14} color="#16a34a" />
                        Phone verified — ready to proceed
                      </div>
                    )}
                  </div>

                  {/* Next Step Button — locked until OTP verified */}
                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={!otpVerified}
                    title={!otpVerified ? 'Please verify your WhatsApp number first' : ''}
                    style={{
                      padding: '0.85rem 2.25rem',
                      fontSize: '0.975rem',
                      borderRadius: '12px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                      background: otpVerified
                        ? 'linear-gradient(135deg, #4f46e5 0%, #312e81 100%)'
                        : '#e2e8f0',
                      color: otpVerified ? '#ffffff' : '#94a3b8',
                      border: 'none',
                      cursor: otpVerified ? 'pointer' : 'not-allowed',
                      boxShadow: otpVerified ? '0 4px 16px rgba(79, 70, 229, 0.3)' : 'none',
                      transition: 'all 0.25s ease',
                      opacity: otpVerified ? 1 : 0.75
                    }}
                  >
                    {!otpVerified && <Lock size={16} />}
                    Next: Academic Enrollment <ArrowRight size={20} />
                  </button>
                </div>



              </div>
            )}

            {/* STEP 2: DEGREE PROGRAM & ACADEMIC DEPARTMENT (ASK DEGREE FIRST) */}
            {currentStep === 2 && (
              <div>
                <div style={{ marginBottom: '1.75rem' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Building2 size={22} color="#4f46e5" /> Step 2: Degree Program & Academic Enrollment
                  </h2>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>
                    Select your Degree Program first. The Academic Department dropdown populates dynamically based on your chosen degree.
                  </p>
                </div>

                {/* Enrolled University / Institution */}
                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label" style={{ fontWeight: '700', color: '#334155', fontSize: '0.875rem' }}>
                    Enrolled University / Institution *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Building2 size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#6366f1' }} />
                    <select
                      className="form-select"
                      style={{ paddingLeft: '2.75rem', height: '48px', fontSize: '0.925rem', width: '100%', borderRadius: '12px', fontWeight: '600' }}
                      value={formData.instituteId}
                      onChange={(e) => setFormData({ ...formData, instituteId: e.target.value })}
                      required
                    >
                      {institutes.length > 0 ? (
                        institutes.map(inst => (
                          <option key={inst._id} value={inst._id}>
                            {inst.instituteName} ({inst.instituteCode})
                          </option>
                        ))
                      ) : (
                        <option value="default_inst">Global Institute of Technology (Default University)</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* DEGREE PROGRAM (ASKED FIRST) */}
                <div className="form-group" style={{ marginBottom: '1.5rem', background: '#f8fafc', padding: '1.25rem', borderRadius: '16px', border: '1.5px solid #e2e8f0' }}>
                  <label className="form-label" style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <GraduationCap size={18} color="#4f46e5" /> 1. Degree Program (Select First) *
                  </label>
                  <select
                    className="form-select"
                    style={{ height: '50px', fontSize: '0.95rem', fontWeight: '800', borderRadius: '12px', border: '2px solid #818cf8', width: '100%', background: '#ffffff', color: '#0f172a' }}
                    value={formData.course}
                    onChange={(e) => handleDegreeChange(e.target.value)}
                    required
                  >
                    <option value="B.Tech - Bachelor of Technology (4-Year)">🎓 B.Tech - Bachelor of Technology (4-Year Program)</option>
                    <option value="B.E. - Bachelor of Engineering (4-Year)">⚙️ B.E. - Bachelor of Engineering (4-Year Program)</option>
                    <option value="B.C.A. - Bachelor of Computer Applications (3-Year)">💻 B.C.A. - Bachelor of Computer Applications (3-Year Program)</option>
                    <option value="B.Sc - Bachelor of Science (3/4-Year)">🔬 B.Sc - Bachelor of Science (Computer Science & IT)</option>
                    <option value="B.B.A. - Bachelor of Business Administration (3-Year)">💼 B.B.A. - Bachelor of Business Administration (3-Year Program)</option>
                    <option value="B.Com - Bachelor of Commerce (3-Year)">📊 B.Com - Bachelor of Commerce (3-Year Program)</option>
                  </select>
                </div>

                {/* DYNAMIC ACADEMIC DEPARTMENT */}
                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label" style={{ fontWeight: '700', color: '#334155', fontSize: '0.875rem' }}>
                    2. Academic Department (Populated for {formData.course.split(' ')[0]}) *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <BookOpen size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#6366f1' }} />
                    <select
                      className="form-select"
                      style={{ paddingLeft: '2.75rem', height: '48px', fontSize: '0.925rem', width: '100%', borderRadius: '12px', fontWeight: '600' }}
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      required
                    >
                      {availableDepartments.map((dept, idx) => (
                        <option key={idx} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* MANDATORY UNIVERSITY ASSIGNED REGISTRATION NUMBER & BATCH */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>

                  {/* Registration / Roll Number */}
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <label className="form-label" style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.875rem', margin: 0 }}>
                        University Registration / Roll No *
                      </label>
                      {formData.enrollmentNumber.trim() && (
                        <span style={{ fontSize: '0.725rem', color: '#059669', fontWeight: '800' }}>
                          ✓ Verified Format
                        </span>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <Hash size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#6366f1' }} />
                      <input
                        type="text"
                        className="form-input"
                        style={{ paddingLeft: '2.75rem', height: '48px', fontSize: '0.95rem', fontWeight: '800', letterSpacing: '0.04em', borderRadius: '12px' }}
                        placeholder="e.g., 2024CSE1042"
                        value={formData.enrollmentNumber}
                        onChange={(e) => setFormData({ ...formData, enrollmentNumber: e.target.value.toUpperCase() })}
                        required
                      />
                    </div>
                  </div>

                  {/* Academic Batch */}
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: '700', color: '#334155', fontSize: '0.875rem' }}>
                      Academic Batch ({isFourYearDegree ? '4-Year Cycle' : '3-Year Cycle'}) *
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Calendar size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#6366f1' }} />
                      <select
                        className="form-select"
                        style={{ paddingLeft: '2.75rem', height: '48px', fontSize: '0.925rem', width: '100%', borderRadius: '12px', fontWeight: '600' }}
                        value={formData.academicYear}
                        onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                        required
                      >
                        {availableBatches.map((bOption, idx) => (
                          <option key={idx} value={bOption}>
                            {bOption}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                </div>

                {/* 8-SEMESTER SELECTION GRID (CAPPED AT 8 SEMESTERS) & SECTION */}
                <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '1.5rem', border: '1.5px solid #e2e8f0', marginBottom: '1.5rem' }}>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <label className="form-label" style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.925rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Layers size={18} color="#4f46e5" /> Current Semester (Capped at {maxSemesters} Semesters) *
                      </label>
                      <div style={{ fontSize: '0.775rem', color: '#64748b', marginTop: '0.2rem' }}>
                        Select candidate's current enrolled semester.
                      </div>
                    </div>

                    <span style={{
                      background: 'linear-gradient(135deg, #4f46e5, #312e81)',
                      color: '#ffffff',
                      fontSize: '0.775rem',
                      fontWeight: '800',
                      padding: '0.35rem 0.85rem',
                      borderRadius: '20px',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.2)'
                    }}>
                      {currentYearInfo.title}
                    </span>
                  </div>

                  {/* Semester Pill Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${maxSemesters}, 1fr)`, gap: '0.6rem', marginBottom: '1.25rem' }}>
                    {Array.from({ length: maxSemesters }, (_, i) => (i + 1).toString()).map(semVal => {
                      const isSelected = formData.semester === semVal;
                      return (
                        <button
                          key={semVal}
                          type="button"
                          onClick={() => setFormData({ ...formData, semester: semVal })}
                          style={{
                            height: '46px',
                            borderRadius: '10px',
                            border: isSelected ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                            background: isSelected ? 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)' : '#ffffff',
                            color: isSelected ? '#ffffff' : '#334155',
                            fontWeight: '800',
                            fontSize: '0.95rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            boxShadow: isSelected ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none'
                          }}
                        >
                          Sem {semVal}
                        </button>
                      );
                    })}
                  </div>

                  {/* Section Select */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <label style={{ fontWeight: '700', color: '#334155', fontSize: '0.875rem' }}>
                      Class Section / Group:
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      {['A', 'B', 'C', 'D', 'E'].map(sec => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setFormData({ ...formData, section: sec })}
                          style={{
                            width: '42px',
                            height: '40px',
                            borderRadius: '8px',
                            border: formData.section === sec ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                            background: formData.section === sec ? '#4f46e5' : '#ffffff',
                            color: formData.section === sec ? '#ffffff' : '#334155',
                            fontWeight: '800',
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                          }}
                        >
                          {sec}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>

                {/* Step 2 Action Buttons */}
                <div style={{ marginTop: '2.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="btn btn-secondary"
                    style={{
                      padding: '0.85rem 1.75rem',
                      fontSize: '0.95rem',
                      borderRadius: '12px',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#475569'
                    }}
                  >
                    <ArrowLeft size={18} /> Back to Step 1
                  </button>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="btn btn-primary"
                    style={{
                      padding: '0.85rem 2rem',
                      fontSize: '1rem',
                      borderRadius: '12px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      background: 'linear-gradient(135deg, #4f46e5 0%, #312e81 100%)',
                      boxShadow: '0 4px 16px rgba(79, 70, 229, 0.3)'
                    }}
                  >
                    Next: Digital ID Review <ArrowRight size={20} />
                  </button>
                </div>

              </div>
            )}

            {/* STEP 3: CANDIDATE DIGITAL IDENTITY CARD PREVIEW & SUBMISSION */}
            {currentStep === 3 && (
              <div>
                <div style={{ marginBottom: '1.75rem' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Award size={22} color="#4f46e5" /> Step 3: Digital Candidate Identity Preview
                  </h2>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>
                    Review your official digital student credential before completing registration.
                  </p>
                </div>

                {/* Digital Student Identity Card Box */}
                <div style={{
                  background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
                  borderRadius: '20px',
                  padding: '2rem',
                  color: '#ffffff',
                  boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
                  position: 'relative',
                  overflow: 'hidden',
                  marginBottom: '2rem',
                  border: '1px solid rgba(255, 255, 255, 0.15)'
                }}>

                  {/* Watermark Logo */}
                  <div style={{
                    position: 'absolute',
                    top: '-40px',
                    right: '-40px',
                    width: '240px',
                    height: '240px',
                    background: 'radial-gradient(circle, rgba(99, 102, 241, 0.25) 0%, rgba(0,0,0,0) 70%)',
                    pointerEvents: 'none'
                  }} />

                  {/* Card Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid rgba(255, 255, 255, 0.15)', paddingBottom: '1.25rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <div style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '12px',
                        background: 'rgba(255, 255, 255, 0.15)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid rgba(255, 255, 255, 0.25)'
                      }}>
                        <ShieldCheck size={26} color="#818cf8" />
                      </div>
                      <div>
                        <div style={{ fontSize: '1.1rem', fontWeight: '800', letterSpacing: '-0.01em' }}>
                          {selectedInst ? selectedInst.instituteName : 'Global Institute of Technology'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#a5b4fc', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '700', marginTop: '0.1rem' }}>
                          OFFICIAL DIGITAL CANDIDATE IDENTITY CARD
                        </div>
                      </div>
                    </div>

                    <span style={{ background: '#10b981', color: '#ffffff', fontSize: '0.725rem', fontWeight: '800', padding: '0.35rem 0.85rem', borderRadius: '20px', letterSpacing: '0.04em' }}>
                      VERIFIED CANDIDATE
                    </span>
                  </div>

                  {/* Card Details Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1.75rem', alignItems: 'center' }}>

                    {/* Student Photo Avatar Placeholder */}
                    <div style={{
                      width: '105px',
                      height: '125px',
                      borderRadius: '14px',
                      background: 'rgba(255, 255, 255, 0.1)',
                      border: '2px dashed rgba(255, 255, 255, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      color: '#a5b4fc'
                    }}>
                      <User size={38} color="#c7d2fe" />
                      <span style={{ fontSize: '0.65rem', fontWeight: '700' }}>CANDIDATE</span>
                    </div>

                    {/* Candidate Identity Meta Fields */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.1rem' }}>

                      <div>
                        <div style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>Full Name</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#ffffff', marginTop: '0.1rem' }}>
                          {formData.name || 'Ashirwad Kumar'}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>University Roll / Reg No</div>
                        <div style={{ fontSize: '1rem', fontWeight: '800', color: '#38bdf8', letterSpacing: '0.05em', marginTop: '0.1rem' }}>
                          {formData.enrollmentNumber || 'UNASSIGNED'}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>Degree & Department</div>
                        <div style={{ fontSize: '0.875rem', fontWeight: '700', color: '#ffffff', marginTop: '0.1rem' }}>
                          {formData.course.split(' ')[0]} - {formData.department}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>Academic Batch & Semester</div>
                        <div style={{ fontSize: '0.875rem', fontWeight: '700', color: '#ffffff', marginTop: '0.1rem' }}>
                          {formData.academicYear.split(' ')[0]} • Sem {formData.semester} (Sec {formData.section})
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>Official Email</div>
                        <div style={{ fontSize: '0.825rem', fontWeight: '600', color: '#cbd5e1', marginTop: '0.1rem' }}>
                          {formData.email}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: '600' }}>Verified WhatsApp Contact</div>
                        <div style={{ fontSize: '0.825rem', fontWeight: '700', color: '#34d399', marginTop: '0.1rem' }}>
                          {formData.phone} ✓
                        </div>
                      </div>

                    </div>

                  </div>

                  {/* Footer Seal Declaration */}
                  <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.15)', marginTop: '1.5rem', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.725rem', color: '#94a3b8' }}>
                    <div>Verified by Invigilo Online Examination & Proctoring Security System</div>
                    <div style={{ fontWeight: '700', color: '#e2e8f0' }}>ID: REG-{Date.now().toString().slice(-6)}</div>
                  </div>

                </div>

                {/* Final Step Action Buttons */}
                <div style={{ marginTop: '2.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="btn btn-secondary"
                    style={{
                      padding: '0.85rem 1.75rem',
                      fontSize: '0.95rem',
                      borderRadius: '12px',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#475569'
                    }}
                  >
                    <ArrowLeft size={18} /> Back to Step 2
                  </button>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                    style={{
                      padding: '0.95rem 2.25rem',
                      fontSize: '1.05rem',
                      borderRadius: '12px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                      background: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
                      boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)'
                    }}
                  >
                    {submitting ? 'Registering Candidate Account...' : 'Complete Registration & Launch Portal'}
                    <ArrowRight size={20} />
                  </button>
                </div>

              </div>
            )}

          </form>

          {/* Footer Back to Common Login */}
          <div style={{
            textAlign: 'center',
            marginTop: '2.5rem',
            paddingTop: '1.5rem',
            borderTop: '1px solid #e2e8f0',
            fontSize: '0.9rem',
            color: '#64748b'
          }}>
            Already registered as a candidate?{' '}
            <Link to="/login" style={{ color: '#4f46e5', fontWeight: '800', textDecoration: 'none' }}>
              Sign In on Common Portal Login
            </Link>
          </div>

        </div>

      </div>
    </div>
  );
};

export default StudentRegisterPage;
