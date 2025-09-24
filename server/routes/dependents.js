const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const {
  getDependents,
  createDependent,
  updateDependent,
  deleteDependent,
  dependentValidation
} = require('../controllers/taxController');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/dependents - Get all dependents for user
router.get('/', getDependents);

// POST /api/dependents - Create new dependent
router.post('/', dependentValidation, createDependent);

// PUT /api/dependents/:id - Update dependent
router.put('/:id', dependentValidation, updateDependent);

// DELETE /api/dependents/:id - Delete dependent
router.delete('/:id', deleteDependent);

module.exports = router;