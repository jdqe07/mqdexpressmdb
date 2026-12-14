const Teacher = require('../models/Teacher');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// CREATE TEACHER (Teacher role only)
exports.createTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.create(req.teacherData || req.body);
    res.location(`/api/teachers/${teacher.id}`).status(201).json({
      message: 'Teacher created successfully',
      data: teacher
    });
  } catch (error) {
    next(error);
  }
};

// GET ALL TEACHERS (with pagination and filtering)
exports.getTeachers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const rawLimit = parseInt(req.query.limit, 10);
    const limit = Math.min(100, Math.max(1, Number.isNaN(rawLimit) ? 10 : rawLimit));
    const skip = (page - 1) * limit;

    const filter = {};

    if (typeof req.query.department === 'string' && req.query.department.trim()) {
      filter.department = new RegExp(escapeRegex(req.query.department.trim()), 'i');
    }

    if (typeof req.query.subject === 'string' && req.query.subject.trim()) {
      filter.subject = new RegExp(escapeRegex(req.query.subject.trim()), 'i');
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [
        { name: pattern },
        { department: pattern },
        { subject: pattern },
        { email: pattern },
        { contact: pattern }
      ];
    }

    const [teachers, total] = await Promise.all([
      Teacher.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      Teacher.countDocuments(filter)
    ]);

    res.status(200).json({
      count: teachers.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: teachers
    });
  } catch (error) {
    next(error);
  }
};

// GET TEACHER BY ID
exports.getTeacherById = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).json({
        message: 'Teacher not found'
      });
    }
    res.status(200).json({
      data: teacher
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE TEACHER
exports.updateTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.findByIdAndUpdate(
      req.params.id,
      { $set: req.teacherData || req.body },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );
    if (!teacher) {
      return res.status(404).json({
        message: 'Teacher not found'
      });
    }
    res.status(200).json({
      message: 'Teacher updated successfully',
      data: teacher
    });
  } catch (error) {
    next(error);
  }
};

// DELETE TEACHER
exports.deleteTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.findByIdAndDelete(req.params.id);
    if (!teacher) {
      return res.status(404).json({
        message: 'Teacher not found'
      });
    }
    res.status(200).json({
      message: 'Teacher deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
