const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const {
  getDeductions,
  createDeduction,
  updateDeduction,
  deleteDeduction,
  deductionValidation
} = require('../controllers/taxController');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/deductions - Get all deductions for user
router.get('/', getDeductions);

// POST /api/deductions - Create new deduction
router.post('/', deductionValidation, createDeduction);

// PUT /api/deductions/:id - Update deduction
router.put('/:id', deductionValidation, updateDeduction);

// DELETE /api/deductions/:id - Delete deduction
router.delete('/:id', deleteDeduction);

module.exports = router;