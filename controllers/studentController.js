const Student = require('../models/Student');

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Validate and allow only student fields from req.body.
function extractStudentData(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Please provide student details.');
  }

  for (const field of ['studentId', 'name', 'course', 'email']) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      throw createHttpError(400, `${field} is required and must be text.`);
    }
  }

  if (
    !['string', 'number'].includes(typeof body.yearLevel) ||
    !String(body.yearLevel).trim() ||
    !Number.isInteger(Number(body.yearLevel))
  ) {
    throw createHttpError(400, 'Year level must be a whole number from 1 to 6.');
  }

  if (body.contact !== undefined && typeof body.contact !== 'string') {
    throw createHttpError(400, 'Contact must be text.');
  }

  return {
    studentId: body.studentId.trim(),
    name: body.name.trim(),
    course: body.course.trim(),
    yearLevel: Number(body.yearLevel),
    email: body.email.trim(),
    contact: body.contact ? body.contact.trim() : ''
  };
}

// CREATE STUDENT
exports.createStudent = async (req, res, next) => {
  try {
    const studentData = req.studentData || extractStudentData(req.body);
    const student = await Student.create(studentData);
    res.location(`/api/students/${student.id}`).status(201).json({
      message: 'Student created successfully',
      data: student
    });
  } catch (error) {
    next(error);
  }
};

// GET ALL STUDENTS (with pagination and filtering)
exports.getStudents = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const rawLimit = parseInt(req.query.limit, 10);
    const limit = Math.min(100, Math.max(1, Number.isNaN(rawLimit) ? 10 : rawLimit));
    const skip = (page - 1) * limit;

    const filter = {};

    if (typeof req.query.studentId === 'string' && req.query.studentId.trim()) {
      filter.studentId = new RegExp(escapeRegex(req.query.studentId.trim()), 'i');
    }

    if (typeof req.query.course === 'string' && req.query.course.trim()) {
      filter.course = new RegExp(escapeRegex(req.query.course.trim()), 'i');
    }

    if (req.query.yearLevel !== undefined && String(req.query.yearLevel).trim() !== '') {
      const year = Number(req.query.yearLevel);
      if (Number.isInteger(year)) {
        filter.yearLevel = year;
      }
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [
        { studentId: pattern },
        { name: pattern },
        { course: pattern },
        { email: pattern },
        { contact: pattern }
      ];
    }

    const [students, total] = await Promise.all([
      Student.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      Student.countDocuments(filter)
    ]);

    res.status(200).json({
      count: students.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: students
    });
  } catch (error) {
    next(error);
  }
};

// GET STUDENT BY ID
exports.getStudentById = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }
    res.status(200).json({
      data: student
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE STUDENT
exports.updateStudent = async (req, res, next) => {
  try {
    const studentData = req.studentData || extractStudentData(req.body);
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { $set: studentData },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );
    if (!student) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }
    res.status(200).json({
      message: 'Student updated successfully',
      data: student
    });
  } catch (error) {
    next(error);
  }
};

// DELETE STUDENT
exports.deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }
    res.status(200).json({
      message: 'Student deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
