const fs = require('fs');
const path = require('path');
const ExamRecording = require('../models/ExamRecording');
const TestAttempt = require('../models/TestAttempt');
const Test = require('../models/Test');
const User = require('../models/User');
const Student = require('../models/Student');
const Violation = require('../models/Violation');
const AuditLog = require('../models/AuditLog');

// @desc    Upload exam screen recording & save MongoDB metadata
// @route   POST /api/exam-recordings/upload
// @access  Private (STUDENT)
const uploadRecording = async (req, res) => {
  try {
    const { attemptId, durationSeconds } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ message: 'No recording file uploaded' });
    }

    const attempt = await TestAttempt.findOne({ attemptId }).populate('testId');
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt not found' });
    }

    const studentUser = await User.findById(attempt.studentId);
    const studentDoc = await Student.findOne({ userId: attempt.studentId });
    const studentName = studentUser?.name || studentDoc?.name || req.user.name || 'Candidate';
    const test = attempt.testId || (await Test.findById(attempt.testId));

    const now = new Date();
    const yearStr = String(now.getFullYear());
    const monthStr = String(now.getMonth() + 1).padStart(2, '0');
    const dayStr = String(now.getDate()).padStart(2, '0');

    const examFolder = `exam_${test?._id || 'unknown'}`;
    const studentFolder = `student_${attempt.studentId}`;
    const attemptFolder = `attempt_${attempt._id}`;

    // Target structured directory
    const targetDir = path.join(
      __dirname,
      '..',
      'recordings',
      yearStr,
      monthStr,
      dayStr,
      examFolder,
      studentFolder,
      attemptFolder
    );

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const targetFilePath = path.join(targetDir, 'screen-recording.webm');
    fs.renameSync(file.path, targetFilePath);

    // Relative web URL path
    const relativeWebPath = `/recordings/${yearStr}/${monthStr}/${dayStr}/${examFolder}/${studentFolder}/${attemptFolder}/screen-recording.webm`;

    // Fetch violations for proctoring summary
    const violations = await Violation.find({ attemptId: attempt.attemptId });
    const fullscreenExits = violations.filter(v => v.eventType === 'ESCAPE_KEY_EXIT_FULLSCREEN' || v.eventType === 'FULLSCREEN_EXIT').length;
    const tabSwitches = violations.filter(v => v.eventType === 'TAB_SWITCH' || v.eventType === 'BLUR_WINDOW').length;
    const faceWarnings = violations.filter(v => v.eventType === 'FACE_NOT_DETECTED').length;
    const multipleFaceWarnings = violations.filter(v => v.eventType === 'MULTIPLE_FACES').length;
    const suspiciousEvents = violations.length;

    let computedProctoringStatus = 'Normal';
    if (attempt.status === 'TERMINATED') {
      computedProctoringStatus = 'Terminated';
    } else if (suspiciousEvents >= 3 || fullscreenExits > 1 || tabSwitches > 2) {
      computedProctoringStatus = 'Suspicious';
    } else if (suspiciousEvents > 0) {
      computedProctoringStatus = 'Warning';
    }

    const durationSec = durationSeconds
      ? Number(durationSeconds)
      : Math.max(0, Math.floor((new Date() - new Date(attempt.startedAt)) / 1000));

    // Save or update ExamRecording document
    let recordingDoc = await ExamRecording.findOne({ attemptId: attempt._id });
    if (recordingDoc) {
      recordingDoc.endedAt = now;
      recordingDoc.durationSeconds = durationSec;
      recordingDoc.fileName = 'screen-recording.webm';
      recordingDoc.filePath = relativeWebPath;
      recordingDoc.fileSize = file.size;
      recordingDoc.recordingStatus = 'completed';
      recordingDoc.proctoringStatus = computedProctoringStatus;
      recordingDoc.proctoringSummary = {
        fullscreenExits,
        tabSwitches,
        faceWarnings,
        multipleFaceWarnings,
        suspiciousEvents
      };
      await recordingDoc.save();
    } else {
      recordingDoc = await ExamRecording.create({
        examId: attempt.testId,
        attemptId: attempt._id,
        studentId: attempt.studentId,
        facultyId: test?.facultyId || req.user._id,
        instituteId: attempt.instituteId || test?.instituteId,
        studentName,
        examName: test?.testName || 'Proctored Exam',
        subject: test?.subject || 'General',
        startedAt: attempt.startedAt,
        endedAt: now,
        durationSeconds: durationSec,
        fileName: 'screen-recording.webm',
        filePath: relativeWebPath,
        fileSize: file.size,
        mimeType: file.mimetype || 'video/webm',
        recordingStatus: 'completed',
        proctoringStatus: computedProctoringStatus,
        proctoringSummary: {
          fullscreenExits,
          tabSwitches,
          faceWarnings,
          multipleFaceWarnings,
          suspiciousEvents
        }
      });
    }

    // Update TestAttempt with recording info
    attempt.recordingUrl = relativeWebPath;
    attempt.recordingFilename = 'screen-recording.webm';
    attempt.recordingSize = file.size;
    attempt.recordingDurationSeconds = durationSec;
    await attempt.save();

    console.log(`[ExamRecording] Created/Updated for attempt ${attemptId} → ${relativeWebPath}`);

    return res.status(201).json({
      message: 'Exam recording and metadata saved successfully',
      recording: recordingDoc
    });
  } catch (error) {
    console.error('[Upload Exam Recording Error]', error);
    return res.status(500).json({ message: 'Failed to save exam recording metadata: ' + error.message });
  }
};

// @desc    Get Filtered Exam Recordings List
// @route   GET /api/exam-recordings
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getRecordings = async (req, res) => {
  try {
    const {
      studentName,
      examId,
      subject,
      recordingStatus,
      proctoringStatus,
      fromDate,
      toDate
    } = req.query;

    const filter = {};

    if (req.user.role !== 'ADMIN' && req.user.instituteId) {
      filter.$or = [
        { instituteId: req.user.instituteId },
        { instituteId: null },
        { instituteId: { $exists: false } }
      ];
    }

    if (studentName) {
      filter.studentName = { $regex: studentName, $options: 'i' };
    }
    if (examId) {
      filter.examId = examId;
    }
    if (subject && subject !== 'All') {
      filter.subject = { $regex: subject, $options: 'i' };
    }
    if (recordingStatus && recordingStatus !== 'All') {
      filter.recordingStatus = recordingStatus.toLowerCase();
    }
    if (proctoringStatus && proctoringStatus !== 'All') {
      filter.proctoringStatus = proctoringStatus;
    }
    if (fromDate || toDate) {
      filter.startedAt = {};
      if (fromDate) filter.startedAt.$gte = new Date(fromDate);
      if (toDate) {
        const endDateObj = new Date(toDate);
        endDateObj.setHours(23, 59, 59, 999);
        filter.startedAt.$lte = endDateObj;
      }
    }

    const recordings = await ExamRecording.find(filter)
      .populate('examId', 'testName subject durationMinutes totalMarks')
      .populate('studentId', 'name email studentIdStr')
      .sort({ startedAt: -1 });

    // Aggregate overview stats
    const totalRecordings = await ExamRecording.countDocuments(filter);
    
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayExams = await ExamRecording.countDocuments({ ...filter, startedAt: { $gte: todayStart } });
    
    const flaggedSessions = await ExamRecording.countDocuments({ ...filter, proctoringStatus: { $in: ['Suspicious', 'Terminated', 'Warning'] } });

    return res.json({
      stats: {
        totalRecordings,
        todayExams,
        flaggedSessions
      },
      recordings
    });
  } catch (error) {
    console.error('[Get Recordings Error]', error);
    return res.status(500).json({ message: 'Failed to fetch exam recordings' });
  }
};

// @desc    Get Single Recording with Timeline Events
// @route   GET /api/exam-recordings/:id
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getRecordingById = async (req, res) => {
  try {
    const { id } = req.params;
    const recording = await ExamRecording.findById(id)
      .populate('examId')
      .populate('attemptId')
      .populate('studentId', 'name email studentIdStr collegeName course year');

    if (!recording) {
      return res.status(404).json({ message: 'Exam recording not found' });
    }

    const attempt = recording.attemptId || (await TestAttempt.findById(recording.attemptId));
    const attemptStartedAt = attempt ? new Date(attempt.startedAt) : new Date(recording.startedAt);

    // Build timeline events
    const timelineEvents = [];
    timelineEvents.push({
      eventId: 'evt_start',
      timestamp: attemptStartedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      offsetSeconds: 0,
      title: 'Exam Started',
      description: 'Candidate granted screen share permissions and launched exam interface.',
      severity: 'INFO'
    });

    if (attempt) {
      const violations = await Violation.find({ attemptId: attempt.attemptId }).sort({ createdAt: 1 });
      violations.forEach((v, idx) => {
        const eventTime = new Date(v.createdAt);
        const offsetSec = Math.max(0, Math.floor((eventTime - attemptStartedAt) / 1000));
        let title = 'Proctoring Warning';
        if (v.eventType === 'ESCAPE_KEY_EXIT_FULLSCREEN' || v.eventType === 'FULLSCREEN_EXIT') {
          title = 'Fullscreen Exit Detected';
        } else if (v.eventType === 'TAB_SWITCH' || v.eventType === 'BLUR_WINDOW') {
          title = 'Tab Switch / Window Focus Lost';
        } else if (v.eventType === 'FACE_NOT_DETECTED') {
          title = 'Face Not Detected';
        } else if (v.eventType === 'MULTIPLE_FACES') {
          title = 'Multiple Faces Detected';
        }

        timelineEvents.push({
          eventId: `evt_${idx + 1}`,
          timestamp: eventTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          offsetSeconds: offsetSec,
          title,
          description: v.description || `Violation event triggered: ${v.eventType}`,
          severity: v.automaticAction === 'EXAM_TERMINATED' ? 'CRITICAL' : 'WARNING'
        });
      });

      if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
        const submittedTime = attempt.submittedAt ? new Date(attempt.submittedAt) : new Date(recording.endedAt || Date.now());
        const endOffset = Math.max(0, Math.floor((submittedTime - attemptStartedAt) / 1000));
        timelineEvents.push({
          eventId: 'evt_end',
          timestamp: submittedTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          offsetSeconds: endOffset,
          title: attempt.status === 'AUTO_SUBMITTED' ? 'Exam Auto-Submitted (Time Expired)' : 'Exam Successfully Submitted',
          description: attempt.submissionReason || 'Exam ended cleanly by candidate.',
          severity: 'SUCCESS'
        });
      } else if (attempt.status === 'TERMINATED') {
        const termTime = new Date(recording.endedAt || Date.now());
        const termOffset = Math.max(0, Math.floor((termTime - attemptStartedAt) / 1000));
        timelineEvents.push({
          eventId: 'evt_term',
          timestamp: termTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          offsetSeconds: termOffset,
          title: 'Exam Terminated',
          description: attempt.terminationReason || 'Exam terminated due to security policy violations.',
          severity: 'CRITICAL'
        });
      }
    }

    timelineEvents.sort((a, b) => a.offsetSeconds - b.offsetSeconds);

    return res.json({
      recording,
      timelineEvents
    });
  } catch (error) {
    console.error('[Get Recording Details Error]', error);
    return res.status(500).json({ message: 'Failed to fetch recording details' });
  }
};

// @desc    Faculty Save/Update Review Remarks
// @route   PATCH /api/exam-recordings/:id/review
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const submitReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { reviewStatus, remarks } = req.body;

    const recording = await ExamRecording.findById(id);
    if (!recording) {
      return res.status(404).json({ message: 'Exam recording not found' });
    }

    recording.review = {
      reviewedBy: req.user._id,
      reviewedByName: req.user.name,
      reviewStatus: reviewStatus || 'no_issue',
      remarks: remarks || '',
      reviewedAt: new Date()
    };

    await recording.save();

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_RECORDING_REVIEW',
      entityType: 'EXAM_RECORDING',
      entityId: id,
      instituteId: recording.instituteId,
      description: `Faculty ${req.user.name} reviewed screen recording for student '${recording.studentName}'. Status: ${reviewStatus}`
    }).catch(() => null);

    return res.json({
      message: 'Faculty review saved successfully',
      recording
    });
  } catch (error) {
    console.error('[Submit Review Error]', error);
    return res.status(500).json({ message: 'Failed to save review' });
  }
};

// @desc    Delete Exam Recording
// @route   DELETE /api/exam-recordings/:id
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const deleteRecording = async (req, res) => {
  try {
    const { id } = req.params;
    const recording = await ExamRecording.findById(id);
    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    // Attempt to remove local video file if present
    if (recording.filePath) {
      const fullPath = path.join(__dirname, '..', recording.filePath.replace(/^\/recordings\//, 'recordings/'));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    await ExamRecording.findByIdAndDelete(id);

    return res.json({ message: 'Recording deleted successfully' });
  } catch (error) {
    console.error('[Delete Recording Error]', error);
    return res.status(500).json({ message: 'Failed to delete recording' });
  }
};

module.exports = {
  uploadRecording,
  getRecordings,
  getRecordingById,
  submitReview,
  deleteRecording
};
