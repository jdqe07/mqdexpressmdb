const express = require('express');
const router = express.Router();

const {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent
} = require('../controllers/studentController');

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
