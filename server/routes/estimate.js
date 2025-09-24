const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const {
  estimateTax,
  getFilingHistory
} = require('../controllers/taxController');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// POST /api/estimate - Calculate tax estimate
router.post('/', estimateTax);

// GET /api/estimate/history - Get filing history
router.get('/history', getFilingHistory);

module.exports = router;