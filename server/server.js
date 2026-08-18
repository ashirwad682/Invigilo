const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const setupProctoringSocket = require('./sockets/proctoringSocket');

dotenv.config();

const app = express();
const server = http.createServer(app);

// Socket.IO real-time setup
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']
  }
});
setupProctoringSocket(io);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Attach Socket.IO to req
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Direct Express handleRequest handler for Engine.IO/Socket.io on Serverless (Vercel)
app.all('/socket.io*', (req, res) => {
  try {
    if (io && io.engine) {
      io.engine.handleRequest(req, res);
    } else {
      res.status(503).json({ message: 'Socket engine initializing' });
    }
  } catch (err) {
    console.error('[Socket Engine Error]', err);
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
});

// Serve screen recordings & uploads as static files
app.use('/recordings', express.static(path.join(__dirname, 'recordings')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// Database Connection Middleware (crucial for Serverless lambdas)
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('[DB Middleware Error]', err);
    return res.status(500).json({ message: `Database Connection Error: ${err.message}` });
  }
});

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/profile', require('./routes/profileRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/institute', require('./routes/instituteRoutes'));
app.use('/api/faculty', require('./routes/facultyRoutes'));
app.use('/api/exams', require('./routes/examRoutes'));
app.use('/api/student/exams', require('./routes/examRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));
app.use('/api/proctoring', require('./routes/proctoringRoutes'));
app.use('/api/exam-recordings', require('./routes/examRecordingRoutes'));
app.use('/api/results', require('./routes/resultRoutes'));
app.use('/api/certificates', require('./routes/certificateRoutes'));
app.use('/api/verify', require('./routes/verifyRoutes'));

// Root Health Endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'ONLINE',
    service: 'ExamShield Online Examination & Proctoring Platform',
    version: '1.0.0',
    timestamp: new Date()
  });
});

// Central Error Handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Server Error]', err);
  res.status(500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`[ExamShield Server] Running on port ${PORT}`);
});

module.exports = app;
