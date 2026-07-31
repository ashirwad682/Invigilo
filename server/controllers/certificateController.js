const Certificate = require('../models/Certificate');

// @desc    Get Student Certificates (Only Approved & Issued ones)
// @route   GET /api/student/certificates
// @access  Private (STUDENT)
const getStudentCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find({
      studentId: req.user._id,
      status: { $in: ['Issued', 'Approved'] }
    })
      .populate('testId', 'testName subject')
      .sort({ createdAt: -1 });

    return res.json({ certificates });
  } catch (error) {
    console.error('[Get Student Certificates Error]', error);
    return res.status(500).json({ message: 'Failed to fetch student certificates' });
  }
};

// @desc    Get Pending Certificates for Faculty Approval
// @route   GET /api/certificates/pending
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getPendingCertificates = async (req, res) => {
  try {
    const filter = { status: { $in: ['Pending', 'Awaiting Faculty Approval'] } };
    if (req.user.instituteId) {
      filter.instituteId = req.user.instituteId;
    }

    const certificates = await Certificate.find(filter)
      .populate('studentId', 'name email studentIdStr')
      .populate('testId', 'testName subject')
      .sort({ createdAt: -1 });

    return res.json({ certificates });
  } catch (error) {
    console.error('[Get Pending Certificates Error]', error);
    return res.status(500).json({ message: 'Failed to fetch pending certificates' });
  }
};

// @desc    Update Certificate Details / Correction
// @route   PUT /api/certificates/:certId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const updateCertificateDetails = async (req, res) => {
  try {
    const { certId } = req.params;
    const { studentName, testTitle, percentage, instituteName } = req.body;

    const cert = await Certificate.findById(certId);
    if (!cert) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    if (studentName) cert.studentName = studentName.trim();
    if (testTitle) cert.testTitle = testTitle.trim();
    if (percentage !== undefined) cert.percentage = Number(percentage);
    if (instituteName) cert.instituteName = instituteName.trim();

    await cert.save();
    return res.json({ message: 'Certificate details corrected successfully', certificate: cert });
  } catch (error) {
    console.error('[Update Certificate Error]', error);
    return res.status(500).json({ message: 'Failed to update certificate details' });
  }
};

// @desc    Approve and Release Certificate to Student
// @route   POST /api/certificates/:certId/approve
// @route   PATCH /api/certificates/:certId/status
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const approveCertificate = async (req, res) => {
  try {
    const { certId } = req.params;
    const { status, studentName, testTitle } = req.body;

    const cert = await Certificate.findById(certId);
    if (!cert) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    if (studentName) cert.studentName = studentName.trim();
    if (testTitle) cert.testTitle = testTitle.trim();
    
    cert.status = status || 'Issued';
    cert.issueDate = new Date();
    await cert.save();

    console.log(`[Certificate Approved & Issued] Certificate ${cert.verificationId} released for ${cert.studentName}`);

    return res.json({
      message: 'Certificate approved and published to candidate portal successfully',
      certificate: cert
    });
  } catch (error) {
    console.error('[Approve Certificate Error]', error);
    return res.status(500).json({ message: 'Failed to approve certificate' });
  }
};

// @desc    Reject Certificate Request
// @route   POST /api/certificates/:certId/reject
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const rejectCertificate = async (req, res) => {
  try {
    const { certId } = req.params;
    const { reason } = req.body;

    const cert = await Certificate.findById(certId);
    if (!cert) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    cert.status = 'Rejected';
    await cert.save();

    return res.json({ message: 'Certificate request rejected', certificate: cert });
  } catch (error) {
    console.error('[Reject Certificate Error]', error);
    return res.status(500).json({ message: 'Failed to reject certificate' });
  }
};

// @desc    Public Certificate Verification (QR Scan / URL lookup)
// @route   GET /api/verify/certificate/:verificationId
// @access  Public
const verifyCertificate = async (req, res) => {
  try {
    const { verificationId } = req.params;

    const certificate = await Certificate.findOne({ 
      verificationId: verificationId.trim().toUpperCase() 
    }).populate('instituteId', 'instituteName code city state');

    if (!certificate) {
      return res.status(404).json({ 
        valid: false, 
        message: 'Invalid Certificate ID. No matching examination credential found in Invigilo verification registry.' 
      });
    }

    return res.json({
      valid: true,
      certificate: {
        verificationId: certificate.verificationId,
        studentName: certificate.studentName,
        testTitle: certificate.testTitle,
        percentage: certificate.percentage,
        issueDate: certificate.issueDate,
        instituteName: certificate.instituteId ? certificate.instituteId.instituteName : certificate.instituteName,
        status: certificate.status
      }
    });

  } catch (error) {
    console.error('[Certificate Verification Error]', error);
    return res.status(500).json({ message: 'Certificate verification system error' });
  }
};

module.exports = {
  getStudentCertificates,
  getPendingCertificates,
  updateCertificateDetails,
  approveCertificate,
  rejectCertificate,
  verifyCertificate
};
