const { body, validationResult } = require('express-validator');
const { pool, logAuditEvent } = require('../db/pool');
const taxCalculator = require('../utils/taxCalculator');

// Validation rules
const incomeValidation = [
  body('year').isInt({ min: 2020, max: 2030 }).withMessage('Valid year is required'),
  body('source').trim().isLength({ min: 1, max: 255 }).withMessage('Income source is required'),
  body('grossAmount').isFloat({ min: 0 }).withMessage('Valid gross amount is required'),
  body('taxWithheld').optional().isFloat({ min: 0 }).withMessage('Tax withheld must be non-negative')
];

const deductionValidation = [
  body('year').isInt({ min: 2020, max: 2030 }).withMessage('Valid year is required'),
  body('type').trim().isLength({ min: 1, max: 100 }).withMessage('Deduction type is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Valid deduction amount is required'),
  body('note').optional().trim().isLength({ max: 1000 }).withMessage('Note too long')
];

const dependentValidation = [
  body('name').trim().isLength({ min: 1, max: 255 }).withMessage('Dependent name is required'),
  body('dob').isISO8601().withMessage('Valid date of birth is required'),
  body('relation').trim().isLength({ min: 1, max: 100 }).withMessage('Relationship is required')
];

// Income CRUD operations
const getIncomes = async (req, res) => {
  try {
    const { year } = req.query;
    const userId = req.user.id;

    let query = 'SELECT * FROM incomes WHERE user_id = $1';
    let params = [userId];

    if (year) {
      query += ' AND year = $2';
      params.push(parseInt(year));
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ incomes: result.rows });
  } catch (error) {
    console.error('Get incomes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const createIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { year, source, grossAmount, taxWithheld = 0 } = req.body;
    const userId = req.user.id;

    const result = await pool.query(
      'INSERT INTO incomes (user_id, year, source, gross_amount, tax_withheld) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [userId, year, source, grossAmount, taxWithheld]
    );

    const income = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'CREATE', 'incomes', income.id, null, {
      year, source, gross_amount: grossAmount, tax_withheld: taxWithheld
    });

    res.status(201).json({ income });
  } catch (error) {
    console.error('Create income error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { id } = req.params;
    const { year, source, grossAmount, taxWithheld = 0 } = req.body;
    const userId = req.user.id;

    // Get old values for audit
    const oldResult = await pool.query(
      'SELECT * FROM incomes WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (oldResult.rows.length === 0) {
      return res.status(404).json({ error: 'Income not found' });
    }

    const oldIncome = oldResult.rows[0];

    const result = await pool.query(
      'UPDATE incomes SET year = $3, source = $4, gross_amount = $5, tax_withheld = $6, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId, year, source, grossAmount, taxWithheld]
    );

    const income = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'UPDATE', 'incomes', id, {
      year: oldIncome.year, source: oldIncome.source, 
      gross_amount: oldIncome.gross_amount, tax_withheld: oldIncome.tax_withheld
    }, {
      year, source, gross_amount: grossAmount, tax_withheld: taxWithheld
    });

    res.json({ income });
  } catch (error) {
    console.error('Update income error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const deleteIncome = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get old values for audit
    const oldResult = await pool.query(
      'SELECT * FROM incomes WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (oldResult.rows.length === 0) {
      return res.status(404).json({ error: 'Income not found' });
    }

    const oldIncome = oldResult.rows[0];

    await pool.query(
      'DELETE FROM incomes WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    // Log audit event
    await logAuditEvent(userId, 'DELETE', 'incomes', id, {
      year: oldIncome.year, source: oldIncome.source, 
      gross_amount: oldIncome.gross_amount, tax_withheld: oldIncome.tax_withheld
    }, null);

    res.json({ message: 'Income deleted successfully' });
  } catch (error) {
    console.error('Delete income error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Deduction CRUD operations
const getDeductions = async (req, res) => {
  try {
    const { year } = req.query;
    const userId = req.user.id;

    let query = 'SELECT * FROM deductions WHERE user_id = $1';
    let params = [userId];

    if (year) {
      query += ' AND year = $2';
      params.push(parseInt(year));
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ deductions: result.rows });
  } catch (error) {
    console.error('Get deductions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const createDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { year, type, amount, note } = req.body;
    const userId = req.user.id;

    const result = await pool.query(
      'INSERT INTO deductions (user_id, year, type, amount, note) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [userId, year, type, amount, note]
    );

    const deduction = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'CREATE', 'deductions', deduction.id, null, {
      year, type, amount, note
    });

    res.status(201).json({ deduction });
  } catch (error) {
    console.error('Create deduction error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { id } = req.params;
    const { year, type, amount, note } = req.body;
    const userId = req.user.id;

    // Get old values for audit
    const oldResult = await pool.query(
      'SELECT * FROM deductions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (oldResult.rows.length === 0) {
      return res.status(404).json({ error: 'Deduction not found' });
    }

    const oldDeduction = oldResult.rows[0];

    const result = await pool.query(
      'UPDATE deductions SET year = $3, type = $4, amount = $5, note = $6, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId, year, type, amount, note]
    );

    const deduction = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'UPDATE', 'deductions', id, {
      year: oldDeduction.year, type: oldDeduction.type, 
      amount: oldDeduction.amount, note: oldDeduction.note
    }, {
      year, type, amount, note
    });

    res.json({ deduction });
  } catch (error) {
    console.error('Update deduction error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const deleteDeduction = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get old values for audit
    const oldResult = await pool.query(
      'SELECT * FROM deductions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (oldResult.rows.length === 0) {
      return res.status(404).json({ error: 'Deduction not found' });
    }

    const oldDeduction = oldResult.rows[0];

    await pool.query(
      'DELETE FROM deductions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    // Log audit event
    await logAuditEvent(userId, 'DELETE', 'deductions', id, {
      year: oldDeduction.year, type: oldDeduction.type, 
      amount: oldDeduction.amount, note: oldDeduction.note
    }, null);

    res.json({ message: 'Deduction deleted successfully' });
  } catch (error) {
    console.error('Delete deduction error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Dependent CRUD operations
const getDependents = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      'SELECT * FROM dependents WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );

    res.json({ dependents: result.rows });
  } catch (error) {
    console.error('Get dependents error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const createDependent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { name, dob, relation } = req.body;
    const userId = req.user.id;

    const result = await pool.query(
      'INSERT INTO dependents (user_id, name, dob, relation) VALUES ($1, $2, $3, $4) RETURNING *',
      [userId, name, dob, relation]
    );

    const dependent = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'CREATE', 'dependents', dependent.id, null, {
      name, dob, relation
    });

    res.status(201).json({ dependent });
  } catch (error) {
    console.error('Create dependent error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateDependent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { id } = req.params;
    const { name, dob, relation } = req.body;
    const userId = req.user.id;

    // Get old values for audit
    const oldResult = await pool.query(
      'SELECT * FROM dependents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (oldResult.rows.length === 0) {
      return res.status(404).json({ error: 'Dependent not found' });
    }

    const oldDependent = oldResult.rows[0];

    const result = await pool.query(
      'UPDATE dependents SET name = $3, dob = $4, relation = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId, name, dob, relation]
    );

    const dependent = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'UPDATE', 'dependents', id, {
      name: oldDependent.name, dob: oldDependent.dob, relation: oldDependent.relation
    }, {
      name, dob, relation
    });

    res.json({ dependent });
  } catch (error) {
    console.error('Update dependent error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const deleteDependent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get old values for audit
    const oldResult = await pool.query(
      'SELECT * FROM dependents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (oldResult.rows.length === 0) {
      return res.status(404).json({ error: 'Dependent not found' });
    }

    const oldDependent = oldResult.rows[0];

    await pool.query(
      'DELETE FROM dependents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    // Log audit event
    await logAuditEvent(userId, 'DELETE', 'dependents', id, {
      name: oldDependent.name, dob: oldDependent.dob, relation: oldDependent.relation
    }, null);

    res.json({ message: 'Dependent deleted successfully' });
  } catch (error) {
    console.error('Delete dependent error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Tax estimation
const estimateTax = async (req, res) => {
  try {
    const { year = new Date().getFullYear(), jurisdiction = 'US' } = req.body;
    const userId = req.user.id;

    const calculation = await taxCalculator.calculateTax(userId, year, jurisdiction);

    if (!calculation.success) {
      return res.status(400).json({ error: calculation.error });
    }

    // Save calculation to database
    await taxCalculator.saveTaxCalculation(userId, year, calculation);

    res.json(calculation);
  } catch (error) {
    console.error('Tax estimation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get filing history
const getFilingHistory = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      'SELECT * FROM filings WHERE user_id = $1 ORDER BY year DESC',
      [userId]
    );

    res.json({ filings: result.rows });
  } catch (error) {
    console.error('Get filing history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = {
  // Income
  getIncomes,
  createIncome,
  updateIncome,
  deleteIncome,
  incomeValidation,
  
  // Deductions
  getDeductions,
  createDeduction,
  updateDeduction,
  deleteDeduction,
  deductionValidation,
  
  // Dependents
  getDependents,
  createDependent,
  updateDependent,
  deleteDependent,
  dependentValidation,
  
  // Tax estimation
  estimateTax,
  getFilingHistory
};