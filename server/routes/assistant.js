const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middlewares/authMiddleware');
const { pool } = require('../db/pool');
const OpenAI = require('openai');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Validation rules
const assistantValidation = [
  body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message is required and must be less than 1000 characters'),
  body('context').optional().isObject().withMessage('Context must be an object')
];

// POST /api/assistant - Chat with AI assistant
const chatWithAssistant = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { message, context = {} } = req.body;
    const userId = req.user.id;

    // Get user's tax data for context
    const userContext = await getUserTaxContext(userId, context.year);

    // Create system prompt
    const systemPrompt = `You are a helpful tax assistant for TaxAI. You can help users understand their tax calculations, suggest deductions, and answer general tax questions.

IMPORTANT RULES:
1. NEVER calculate actual tax amounts - only explain how calculations work
2. Always recommend users verify information with a tax professional
3. Be helpful but conservative in your advice
4. Focus on education and explanation rather than specific tax advice
5. If asked about specific tax calculations, explain the process but don't provide exact numbers

User's current tax context:
${JSON.stringify(userContext, null, 2)}

Respond in a helpful, professional manner.`;

    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ],
      max_tokens: 500,
      temperature: 0.7,
    });

    const response = completion.choices[0].message.content;

    res.json({
      response,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('AI Assistant error:', error);
    
    if (error.code === 'insufficient_quota') {
      return res.status(503).json({ 
        error: 'AI service temporarily unavailable. Please try again later.' 
      });
    }
    
    res.status(500).json({ 
      error: 'Unable to process your request. Please try again later.' 
    });
  }
};

// Helper function to get user's tax context
async function getUserTaxContext(userId, year = new Date().getFullYear()) {
  try {
    // Get user info
    const userResult = await pool.query(
      'SELECT full_name, jurisdiction FROM users WHERE id = $1',
      [userId]
    );

    // Get incomes
    const incomeResult = await pool.query(
      'SELECT source, gross_amount, tax_withheld FROM incomes WHERE user_id = $1 AND year = $2',
      [userId, year]
    );

    // Get deductions
    const deductionResult = await pool.query(
      'SELECT type, amount FROM deductions WHERE user_id = $1 AND year = $2',
      [userId, year]
    );

    // Get dependents
    const dependentResult = await pool.query(
      'SELECT name, dob, relation FROM dependents WHERE user_id = $1',
      [userId]
    );

    // Get latest tax calculation
    const filingResult = await pool.query(
      'SELECT * FROM filings WHERE user_id = $1 AND year = $2 ORDER BY created_at DESC LIMIT 1',
      [userId, year]
    );

    return {
      user: userResult.rows[0] || {},
      year,
      incomes: incomeResult.rows,
      deductions: deductionResult.rows,
      dependents: dependentResult.rows,
      latestFiling: filingResult.rows[0] || null
    };
  } catch (error) {
    console.error('Error getting user tax context:', error);
    return {};
  }
}

// POST /api/assistant/explain-calculation - Explain tax calculation
const explainCalculation = async (req, res) => {
  try {
    const { year = new Date().getFullYear() } = req.body;
    const userId = req.user.id;

    // Get user's tax calculation
    const filingResult = await pool.query(
      'SELECT * FROM filings WHERE user_id = $1 AND year = $2 ORDER BY created_at DESC LIMIT 1',
      [userId, year]
    );

    if (filingResult.rows.length === 0) {
      return res.status(404).json({ 
        error: 'No tax calculation found for this year. Please run a tax estimate first.' 
      });
    }

    const filing = filingResult.rows[0];
    const userContext = await getUserTaxContext(userId, year);

    const systemPrompt = `You are a tax explanation assistant. Explain how the tax calculation was performed based on the following data:

Tax Filing Data:
${JSON.stringify(filing, null, 2)}

User Context:
${JSON.stringify(userContext, null, 2)}

Explain:
1. How the taxable income was calculated
2. How the tax brackets were applied
3. Why the final amount is due or refunded
4. Any notable aspects of this calculation

Be educational and clear. Don't provide specific tax advice.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: "Please explain my tax calculation for this year." }
      ],
      max_tokens: 800,
      temperature: 0.5,
    });

    const response = completion.choices[0].message.content;

    res.json({
      explanation: response,
      filing: filing,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Explain calculation error:', error);
    res.status(500).json({ 
      error: 'Unable to explain calculation. Please try again later.' 
    });
  }
};

// POST /api/assistant/suggest-deductions - Suggest deductions based on expenses
const suggestDeductions = async (req, res) => {
  try {
    const { expenses, year = new Date().getFullYear() } = req.body;
    const userId = req.user.id;

    if (!expenses || typeof expenses !== 'string') {
      return res.status(400).json({ 
        error: 'Expenses description is required' 
      });
    }

    const userContext = await getUserTaxContext(userId, year);

    const systemPrompt = `You are a tax deduction suggestion assistant. Based on the user's expense description, suggest potential tax deductions.

User Context:
${JSON.stringify(userContext, null, 2)}

User's Expense Description:
${expenses}

Provide suggestions for:
1. Potential deductible expenses
2. Required documentation
3. Eligibility requirements
4. Any limitations or restrictions

IMPORTANT: Only suggest common, well-established deductions. Always recommend consulting a tax professional for specific advice.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: "Please suggest potential deductions for my expenses." }
      ],
      max_tokens: 600,
      temperature: 0.3,
    });

    const response = completion.choices[0].message.content;

    res.json({
      suggestions: response,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Suggest deductions error:', error);
    res.status(500).json({ 
      error: 'Unable to provide suggestions. Please try again later.' 
    });
  }
};

// Routes
router.post('/', assistantValidation, chatWithAssistant);
router.post('/explain-calculation', explainCalculation);
router.post('/suggest-deductions', suggestDeductions);

module.exports = router;