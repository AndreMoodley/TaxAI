const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const {
  register,
  login,
  logout,
  getCurrentUser,
  registerValidation,
  loginValidation
} = require('../controllers/authController');

const router = express.Router();

// Public routes
router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);

// Protected routes
router.post('/logout', authenticateToken, logout);
router.get('/me', authenticateToken, getCurrentUser);

module.exports = router;