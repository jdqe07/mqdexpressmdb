const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.']
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['teacher', 'student'],
      required: true
    },
    department: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    studentId: {
      type: String,
      trim: true,
      maxlength: 40,
      default: ''
    }
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('User', userSchema);
