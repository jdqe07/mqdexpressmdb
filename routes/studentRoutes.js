const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/authMiddleware');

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
router.post('/', createStudent);

// READ ALL (supports pagination & filtering)
router.get('/', getStudents);

// READ ONE
router.get('/:id', getStudentById);

// UPDATE
router.put('/:id', updateStudent);

// DELETE
router.delete('/:id', deleteStudent);

module.exports = router;
