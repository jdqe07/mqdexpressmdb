const express = require('express');
const mongoose = require('mongoose');
const Student = require('../models/Student');
const router = express.Router();

// Validate and allow only student fields from the user's req.body.
function studentInput(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Please provide student details.' });
  }
  for (const field of ['studentId', 'name', 'course', 'email']) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      return res.status(400).json({ message: `${field} is required and must be text.` });
    }
  }
  if (!['string', 'number'].includes(typeof body.yearLevel) ||
      !String(body.yearLevel).trim() || !Number.isInteger(Number(body.yearLevel))) {
    return res.status(400).json({ message: 'Year level must be a whole number from 1 to 6.' });
  }
  if (body.contact !== undefined && typeof body.contact !== 'string') {
    return res.status(400).json({ message: 'Contact must be text.' });
  }
  req.studentData = {
    studentId: body.studentId, name: body.name, course: body.course,
    yearLevel: Number(body.yearLevel), email: body.email, contact: body.contact || ''
  };
  next();
}

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid student record ID.' });
  }
  next();
});

// READ all students, persisted in MongoDB rather than a static array.
router.get('/', async (req, res) => {
  res.json(await Student.find().sort({ createdAt: -1, _id: -1 }));
});

// READ one student. req.params.id is the MongoDB _id, not the school student ID.
router.get('/:id', async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found.' });
  res.json(student);
});

// CREATE using input fields sent in req.body.
router.post('/', studentInput, async (req, res) => {
  const student = await Student.create(req.studentData);
  res.location(`/students/${student.id}`).status(201).json(student);
});

// UPDATE using the values entered in the same HTML form.
router.put('/:id', studentInput, async (req, res) => {
  const student = await Student.findByIdAndUpdate(req.params.id, { $set: req.studentData }, {
    returnDocument: 'after', runValidators: true
  });
  if (!student) return res.status(404).json({ message: 'Student not found.' });
  res.json(student);
});

// DELETE one student by its MongoDB _id.
router.delete('/:id', async (req, res) => {
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found.' });
  res.status(204).end();
});

module.exports = router;
