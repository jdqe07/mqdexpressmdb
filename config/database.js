const mongoose = require('mongoose');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const User = require('../models/User');

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/MDQ';
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    // Ensure unique indexes exist before accepting requests.
    await Promise.all([Student.init(), Teacher.init(), User.init()]);
    console.log('MongoDB Connected Successfully');
  } catch (error) {
    console.error('Database Connection Failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
