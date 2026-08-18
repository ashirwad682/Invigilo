const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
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

    // 1. Fetch existing recording segments for this attempt to determine segment index
    const existingSegments = await ExamRecording.find({
      $or: [
        { attemptId: attempt._id },
        { attemptIdStr: attempt.attemptId }
      ]
    }).sort({ segmentIndex: 1 });

    const nextSegmentIndex = existingSegments.length + 1;
    const segmentFileName = `segment_${nextSegmentIndex}_${Date.now()}.webm`;
    const targetFilePath = path.join(targetDir, segmentFileName);

    fs.renameSync(file.path, targetFilePath);

    const relativeWebPath = `/recordings/${yearStr}/${monthStr}/${dayStr}/${examFolder}/${studentFolder}/${attemptFolder}/${segmentFileName}`;

    // 2. Fetch violations for proctoring summary
    const violations = await Violation.find({ attemptId: attempt.attemptId });
    const fullscreenExits = violations.filter(v => v.eventType === 'ESCAPE_KEY_EXIT_FULLSCREEN' || v.eventType === 'FULLSCREEN_EXIT').length;
    const tabSwitches = violations.filter(v => v.eventType === 'TAB_SWITCH' || v.eventType === 'BLUR_WINDOW' || v.eventType === 'WINDOW_BLUR').length;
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

    // 3. Always CREATE a NEW ExamRecording segment document
    const segmentTitle = nextSegmentIndex === 1
      ? 'Segment 1 — Initial Exam Session'
      : `Segment ${nextSegmentIndex} — Resumed Exam Session (${attempt.status === 'TERMINATED' ? 'Terminated' : 'Active'})`;

    const recordingDoc = await ExamRecording.create({
      examId: attempt.testId,
      testIdStr: String(attempt.testId?._id || attempt.testId),
      testCode: test?.testCode || test?.code || String(attempt.testId?._id || attempt.testId).slice(-6).toUpperCase(),
      attemptId: attempt._id,
      attemptIdStr: attempt.attemptId,
      studentId: attempt.studentId,
      facultyId: test?.facultyId || req.user._id,
      instituteId: attempt.instituteId || test?.instituteId,
      studentName,
      examName: test?.testName || 'Proctored Exam',
      subject: test?.subject || 'General',
      segmentIndex: nextSegmentIndex,
      segmentTitle,
      startedAt: now,
      endedAt: now,
      durationSeconds: durationSec,
      fileName: segmentFileName,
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

    // Update TestAttempt with latest segment info
    attempt.recordingUrl = relativeWebPath;
    attempt.recordingFilename = segmentFileName;
    attempt.recordingSize = file.size;
    attempt.recordingDurationSeconds = durationSec;
    await attempt.save();

    console.log(`[ExamRecording Segment #${nextSegmentIndex}] Created for attempt ${attemptId} → ${relativeWebPath}`);

    return res.status(201).json({
      message: `Exam recording segment #${nextSegmentIndex} saved successfully`,
      recording: recordingDoc
    });
  } catch (error) {
    console.error('[Upload Exam Recording Error]', error);
    return res.status(500).json({ message: 'Failed to save exam recording metadata: ' + error.message });
  }
};

// @desc    Get Filtered Exam Recordings List (Grouped by Attempt with all Segments)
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
    if (examId && examId !== 'All') {
      const isObjectId = mongoose.Types.ObjectId.isValid(examId);
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          ...(isObjectId ? [{ examId: examId }] : []),
          { testIdStr: examId },
          { testCode: examId }
        ]
      });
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

    const allRecordings = await ExamRecording.find(filter)
      .populate('examId', 'testName subject durationMinutes totalMarks')
      .populate('studentId', 'name email studentIdStr')
      .sort({ startedAt: -1 });

    // Group segments by attemptId / attemptIdStr
    const attemptMap = new Map();
    allRecordings.forEach(rec => {
      const groupKey = String(rec.attemptId?._id || rec.attemptId || rec.attemptIdStr);
      if (!attemptMap.has(groupKey)) {
        attemptMap.set(groupKey, []);
      }
      attemptMap.get(groupKey).push(rec);
    });

    const groupedRecordings = [];
    for (const [key, segmentsList] of attemptMap.entries()) {
      segmentsList.sort((a, b) => (a.segmentIndex || 1) - (b.segmentIndex || 1));
      const primary = segmentsList[0];
      const totalDurationSec = segmentsList.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);

      const statuses = segmentsList.map(s => s.proctoringStatus);
      let aggregatedProctoringStatus = primary.proctoringStatus;
      if (statuses.includes('Terminated')) aggregatedProctoringStatus = 'Terminated';
      else if (statuses.includes('Suspicious')) aggregatedProctoringStatus = 'Suspicious';
      else if (statuses.includes('Warning')) aggregatedProctoringStatus = 'Warning';

      groupedRecordings.push({
        _id: primary._id,
        examId: primary.examId,
        testIdStr: primary.testIdStr,
        testCode: primary.testCode,
        attemptId: primary.attemptId,
        attemptIdStr: primary.attemptIdStr,
        studentId: primary.studentId,
        studentName: primary.studentName,
        examName: primary.examName,
        subject: primary.subject,
        startedAt: primary.startedAt,
        endedAt: segmentsList[segmentsList.length - 1].endedAt || primary.endedAt,
        durationSeconds: totalDurationSec,
        fileName: primary.fileName,
        filePath: primary.filePath,
        fileSize: segmentsList.reduce((acc, s) => acc + (s.fileSize || 0), 0),
        recordingStatus: primary.recordingStatus,
        proctoringStatus: aggregatedProctoringStatus,
        segmentCount: segmentsList.length,
        segments: segmentsList.map(s => ({
          _id: s._id,
          segmentIndex: s.segmentIndex || 1,
          segmentTitle: s.segmentTitle || `Segment ${s.segmentIndex || 1}`,
          fileName: s.fileName,
          filePath: s.filePath,
          fileSize: s.fileSize,
          durationSeconds: s.durationSeconds,
          startedAt: s.startedAt,
          endedAt: s.endedAt,
          proctoringStatus: s.proctoringStatus
        })),
        proctoringSummary: primary.proctoringSummary,
        review: primary.review
      });
    }

    const totalRecordings = groupedRecordings.length;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayExams = groupedRecordings.filter(r => new Date(r.startedAt) >= todayStart).length;
    const flaggedSessions = groupedRecordings.filter(r => ['Suspicious', 'Terminated', 'Warning'].includes(r.proctoringStatus)).length;

    return res.json({
      stats: {
        totalRecordings,
        todayExams,
        flaggedSessions
      },
      recordings: groupedRecordings
    });
  } catch (error) {
    console.error('[Get Recordings Error]', error);
    return res.status(500).json({ message: 'Failed to fetch exam recordings' });
  }
};

// @desc    Get Single Recording with all Segments and Timeline Events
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
    const queryAttemptId = attempt ? attempt._id : recording.attemptId;
    const queryAttemptIdStr = attempt ? attempt.attemptId : recording.attemptIdStr;

    // Fetch all recording segments for this attempt
    const allSegments = await ExamRecording.find({
      $or: [
        ...(queryAttemptId ? [{ attemptId: queryAttemptId }] : []),
        ...(queryAttemptIdStr ? [{ attemptIdStr: queryAttemptIdStr }] : [])
      ]
    }).sort({ segmentIndex: 1 });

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
        } else if (v.eventType === 'TAB_SWITCH' || v.eventType === 'BLUR_WINDOW' || v.eventType === 'WINDOW_BLUR') {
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
      allSegments,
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

    // Remove local video file if present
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

// @desc    Stream Exam Recording WebM Video with HTTP 206 Partial Content
// @route   GET /api/exam-recordings/stream
// @access  Public / Private
const findRecordingFileOnDisk = (targetPath) => {
  const baseDir = path.join(__dirname, '..', 'recordings');
  if (!fs.existsSync(baseDir)) {
    try { fs.mkdirSync(baseDir, { recursive: true }); } catch (_) {}
    return null;
  }

  if (targetPath) {
    const cleanRel = String(targetPath).replace(/^\/?(recordings\/)?/, '');
    const directPath = path.join(baseDir, cleanRel);
    if (fs.existsSync(directPath) && fs.statSync(directPath).isFile() && fs.statSync(directPath).size > 0) {
      return directPath;
    }

    const targetName = path.basename(targetPath);
    const searchByName = (dir) => {
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            const found = searchByName(full);
            if (found) return found;
          } else if ((entry.name === targetName || entry.name.includes(targetName)) && fs.statSync(full).size > 0) {
            return full;
          }
        }
      } catch (_) {}
      return null;
    };

    const nameMatch = searchByName(baseDir);
    if (nameMatch) return nameMatch;
  }

  // Fallback: search ANY non-empty .webm or .mp4 recording on disk
  const searchAnyVideo = (dir) => {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          const found = searchAnyVideo(full);
          if (found) return found;
        } else if ((entry.name.endsWith('.webm') || entry.name.endsWith('.mp4')) && fs.statSync(full).size > 0) {
          return full;
        }
      }
    } catch (_) {}
    return null;
  };

  return searchAnyVideo(baseDir);
};

// @desc    Stream Exam Recording WebM Video with HTTP 206 Partial Content
// @route   GET /api/exam-recordings/stream
// @access  Public / Private
const streamRecordingFile = async (req, res) => {
  try {
    const { attemptId, segmentId, filePath: reqFilePath } = req.query;
    let targetRelativePath = reqFilePath;

    if (!targetRelativePath && segmentId) {
      const rec = await ExamRecording.findById(segmentId);
      if (rec) targetRelativePath = rec.filePath;
    }

    if (!targetRelativePath && attemptId) {
      const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
      const rec = await ExamRecording.findOne({
        $or: [
          { attemptIdStr: attemptId },
          ...(isObjectId ? [{ attemptId }] : [])
        ]
      }).sort({ segmentIndex: -1 });

      if (rec && rec.filePath) {
        targetRelativePath = rec.filePath;
      } else {
        const attempt = await TestAttempt.findOne({
          $or: [
            { attemptId },
            ...(isObjectId ? [{ _id: attemptId }] : [])
          ]
        });
        if (attempt && attempt.recordingUrl) {
          targetRelativePath = attempt.recordingUrl;
        }
      }
    }

    // Fallback: Check any recent ExamRecording doc
    if (!targetRelativePath) {
      const latestRec = await ExamRecording.findOne({}).sort({ createdAt: -1 });
      if (latestRec && latestRec.filePath) {
        targetRelativePath = latestRec.filePath;
      }
    }

    const absolutePath = findRecordingFileOnDisk(targetRelativePath);

    if (!absolutePath || !fs.existsSync(absolutePath)) {
      return res.status(404).json({ message: 'No video recording file found for this session on server disk.' });
    }

    const stat = fs.statSync(absolutePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = (end - start) + 1;

      const fileStream = fs.createReadStream(absolutePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/webm'
      };

      res.writeHead(206, head);
      fileStream.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/webm',
        'Accept-Ranges': 'bytes'
      };

      res.writeHead(200, head);
      fs.createReadStream(absolutePath).pipe(res);
    }
  } catch (error) {
    console.error('[Stream Recording Error]', error);
    if (!res.headersSent) {
      return res.status(500).json({ message: 'Error streaming video file: ' + error.message });
    }
  }
};

module.exports = {
  uploadRecording,
  getRecordings,
  getRecordingById,
  streamRecordingFile,
  submitReview,
  deleteRecording
};
