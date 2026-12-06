const crypto = require('node:crypto');
const User = require('../models/User');
const { signToken } = require('../middleware/authMiddleware');

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(key, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    department: user.department || '',
    studentId: user.studentId || '',
    createdAt: user.createdAt
  };
}

// REGISTER (Teacher or Student)
exports.register = async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw createHttpError(400, 'Please provide registration details.');
    }

    const { fullName, email, password, role, department, studentId } = body;

    if (typeof fullName !== 'string' || !fullName.trim()) {
      throw createHttpError(400, 'Full name is required.');
    }
    if (typeof email !== 'string' || !email.trim()) {
      throw createHttpError(400, 'Email address is required.');
    }
    if (typeof password !== 'string' || password.length < 6) {
      throw createHttpError(400, 'Password must be at least 6 characters long.');
    }
    if (!['teacher', 'student'].includes(role)) {
      throw createHttpError(400, 'Role must be either teacher or student.');
    }

    const user = await User.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password),
      role,
      department: role === 'teacher' && typeof department === 'string' ? department.trim() : '',
      studentId: role === 'student' && typeof studentId === 'string' ? studentId.trim() : ''
    });

    const profile = sanitizeUser(user);
    const token = signToken({
      id: profile.id,
      role: profile.role,
      fullName: profile.fullName,
      email: profile.email
    });

    res.status(201).json({
      message: `${role === 'teacher' ? 'Teacher' : 'Student'} account registered successfully`,
      token,
      user: profile
    });
  } catch (error) {
    next(error);
  }
};

// LOGIN (Teacher or Student)
exports.login = async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw createHttpError(400, 'Please provide email and password.');
    }

    const { email, password } = body;
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      throw createHttpError(400, 'Email and password are required.');
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw createHttpError(401, 'Invalid email or password.');
    }

    const profile = sanitizeUser(user);
    const token = signToken({
      id: profile.id,
      role: profile.role,
      fullName: profile.fullName,
      email: profile.email
    });

    res.status(200).json({
      message: 'Signed in successfully',
      token,
      user: profile
    });
  } catch (error) {
    next(error);
  }
};

// GET CURRENT AUTHENTICATED USER
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }
    res.status(200).json({
      user: sanitizeUser(user)
    });
  } catch (error) {
    next(error);
  }
};
