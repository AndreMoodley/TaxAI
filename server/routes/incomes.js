const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const {
  getIncomes,
  createIncome,
  updateIncome,
  deleteIncome,
  incomeValidation
} = require('../controllers/taxController');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/incomes - Get all incomes for user
router.get('/', getIncomes);

// POST /api/incomes - Create new income
router.post('/', incomeValidation, createIncome);

// PUT /api/incomes/:id - Update income
router.put('/:id', incomeValidation, updateIncome);

// DELETE /api/incomes/:id - Delete income
router.delete('/:id', deleteIncome);

module.exports = router;