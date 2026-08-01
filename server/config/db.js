const mongoose = require('mongoose');

const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) {
    return;
  }
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected successfully: ${conn.connection.host}`);
  } catch (error) {
    console.error(`[MongoDB Error] Primary URI Connection Failed: ${error.message}`);
    console.log(`[MongoDB] Attempting fallback to local MongoDB instance...`);
    try {
      const fallbackConn = await mongoose.connect('mongodb://127.0.0.1:27017/examshield');
      console.log(`[MongoDB] Local Fallback Connected: ${fallbackConn.connection.host}`);
    } catch (fallbackErr) {
      console.error(`[MongoDB Critical] Fallback failed: ${fallbackErr.message}`);
    }
  }
};

module.exports = connectDB;
