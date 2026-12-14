const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/authMiddleware');
const validateStudent = require('../middleware/validateStudent');

const {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent
} = require('../controllers/studentController');

// Both authenticated teachers and students can perform full Student CRUD.
router.use(requireAuth);

// CREATE
router.post('/', validateStudent, createStudent);

// READ ALL (supports pagination & filtering)
router.get('/', getStudents);

// READ ONE (by ID)
router.get('/:id', getStudentById);

// UPDATE
router.put('/:id', validateStudent, updateStudent);

// DELETE
router.delete('/:id', deleteStudent);

module.exports = router;
