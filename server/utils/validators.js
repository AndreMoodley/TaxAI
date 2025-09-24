const { body, validationResult } = require('express-validator');

// Validation result handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array()
    });
  }
  next();
};

// User registration validation
const validateRegistration = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  body('fullName')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('jurisdiction')
    .optional()
    .isIn(['US', 'CA', 'UK', 'AU'])
    .withMessage('Invalid jurisdiction'),
  handleValidationErrors
];

// User login validation
const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

// Income validation
const validateIncome = [
  body('year')
    .isInt({ min: 2020, max: 2030 })
    .withMessage('Year must be between 2020 and 2030'),
  body('source')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Income source is required and must be less than 255 characters'),
  body('grossAmount')
    .isFloat({ min: 0 })
    .withMessage('Gross amount must be a positive number'),
  body('taxWithheld')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Tax withheld must be a positive number'),
  handleValidationErrors
];

// Deduction validation
const validateDeduction = [
  body('year')
    .isInt({ min: 2020, max: 2030 })
    .withMessage('Year must be between 2020 and 2030'),
  body('type')
    .isIn([
      'charitable_contributions',
      'medical_expenses',
      'mortgage_interest',
      'property_taxes',
      'state_local_taxes',
      'business_expenses',
      'education_expenses',
      'retirement_contributions',
      'other'
    ])
    .withMessage('Invalid deduction type'),
  body('amount')
    .isFloat({ min: 0 })
    .withMessage('Amount must be a positive number'),
  body('note')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Note must be less than 500 characters'),
  handleValidationErrors
];

// Dependent validation
const validateDependent = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Name is required and must be less than 255 characters'),
  body('dob')
    .isISO8601()
    .withMessage('Valid date of birth is required'),
  body('relation')
    .isIn(['child', 'spouse', 'parent', 'sibling', 'other'])
    .withMessage('Invalid relation type'),
  handleValidationErrors
];

// Tax estimate validation
const validateTaxEstimate = [
  body('year')
    .isInt({ min: 2020, max: 2030 })
    .withMessage('Year must be between 2020 and 2030'),
  body('jurisdiction')
    .optional()
    .isIn(['US', 'CA', 'UK', 'AU'])
    .withMessage('Invalid jurisdiction'),
  handleValidationErrors
];

// Document upload validation
const validateDocumentUpload = [
  body('documentType')
    .optional()
    .isIn(['receipt', 'tax_form', 'w2', '1099', 'bank_statement', 'other'])
    .withMessage('Invalid document type'),
  handleValidationErrors
];

// AI Assistant validation
const validateAssistantQuery = [
  body('query')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Query must be between 1 and 1000 characters'),
  body('context')
    .optional()
    .isObject()
    .withMessage('Context must be an object'),
  handleValidationErrors
];

// Sanitize input to prevent XSS
const sanitizeInput = (req, res, next) => {
  const sanitize = (obj) => {
    if (typeof obj === 'string') {
      return obj.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    }
    if (typeof obj === 'object' && obj !== null) {
      const sanitized = {};
      for (const key in obj) {
        sanitized[key] = sanitize(obj[key]);
      }
      return sanitized;
    }
    return obj;
  };

  req.body = sanitize(req.body);
  req.query = sanitize(req.query);
  req.params = sanitize(req.params);
  next();
};

// Validate year parameter
const validateYear = (req, res, next) => {
  const year = parseInt(req.params.year || req.query.year);
  if (!year || year < 2020 || year > 2030) {
    return res.status(400).json({ error: 'Invalid year parameter' });
  }
  req.year = year;
  next();
};

module.exports = {
  validateRegistration,
  validateLogin,
  validateIncome,
  validateDeduction,
  validateDependent,
  validateTaxEstimate,
  validateDocumentUpload,
  validateAssistantQuery,
  sanitizeInput,
  validateYear,
  handleValidationErrors
};
