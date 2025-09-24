const OpenAI = require('openai');
const { pool, logAudit } = require('../db/pool');
const taxCalculator = require('../utils/taxCalculator');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

class AssistantController {
  // Get AI assistant response
  async getAssistantResponse(req, res) {
    try {
      const { query, context = {} } = req.body;
      const userId = req.user.id;

      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          error: 'AI Assistant is not available. OpenAI API key not configured.' 
        });
      }

      // Get user's recent tax data for context
      const currentYear = new Date().getFullYear();
      let userContext = '';

      try {
        const [incomesResult, deductionsResult, dependentsResult, latestFilingResult] = await Promise.all([
          pool.query('SELECT source, gross_amount FROM incomes WHERE user_id = $1 AND year = $2 LIMIT 5', [userId, currentYear]),
          pool.query('SELECT type, amount FROM deductions WHERE user_id = $1 AND year = $2 LIMIT 5', [userId, currentYear]),
          pool.query('SELECT name, relation FROM dependents WHERE user_id = $1 LIMIT 3', [userId]),
          pool.query('SELECT * FROM filings WHERE user_id = $1 AND year = $2 ORDER BY created_at DESC LIMIT 1', [userId, currentYear])
        ]);

        const incomes = incomesResult.rows;
        const deductions = deductionsResult.rows;
        const dependents = dependentsResult.rows;
        const latestFiling = latestFilingResult.rows[0];

        userContext = `
User's Tax Context (${currentYear}):
- Incomes: ${incomes.map(i => `${i.source}: $${i.gross_amount}`).join(', ') || 'None recorded'}
- Deductions: ${deductions.map(d => `${d.type}: $${d.amount}`).join(', ') || 'None recorded'}
- Dependents: ${dependents.map(d => `${d.name} (${d.relation})`).join(', ') || 'None recorded'}
- Latest Filing: ${latestFiling ? `Tax: $${latestFiling.calculated_tax}, Refund/Due: $${latestFiling.refund_or_amount_due}` : 'No filing yet'}
        `.trim();
      } catch (error) {
        console.error('Error fetching user context:', error);
        userContext = 'User context unavailable';
      }

      // Create system prompt with strict guidelines
      const systemPrompt = `You are a helpful tax assistant for the TaxAI application. You can help users understand tax concepts, explain calculations, and provide general tax guidance.

IMPORTANT RULES:
1. NEVER calculate actual tax amounts or provide specific tax calculations
2. NEVER give specific financial advice that could be construed as professional tax advice
3. Always recommend users consult with a qualified tax professional for specific situations
4. Focus on explaining concepts, helping with categorization, and answering general questions
5. If asked about specific calculations, explain the process but don't perform the math
6. Be helpful but always emphasize the importance of professional tax advice

User Context:
${userContext}

Additional Context: ${JSON.stringify(context)}

Please respond to the user's question in a helpful, educational manner while following the rules above.`;

      // Get AI response
      const completion = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: query }
        ],
        max_tokens: 500,
        temperature: 0.7,
      });

      const response = completion.choices[0].message.content;

      // Log the interaction
      await logAudit(userId, 'AI_QUERY', 'assistant', null, null, {
        query: query.substring(0, 200), // Truncate for storage
        response_length: response.length,
        timestamp: new Date().toISOString()
      });

      res.json({
        response,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('AI Assistant error:', error);
      
      if (error.code === 'insufficient_quota') {
        return res.status(503).json({ 
          error: 'AI Assistant is temporarily unavailable due to quota limits' 
        });
      }
      
      res.status(500).json({ 
        error: 'Failed to get AI response. Please try again later.' 
      });
    }
  }

  // Get tax calculation explanation
  async explainTaxCalculation(req, res) {
    try {
      const { year } = req.params;
      const userId = req.user.id;

      // Get the latest tax calculation for the year
      const filingResult = await pool.query(
        'SELECT * FROM filings WHERE user_id = $1 AND year = $2 ORDER BY created_at DESC LIMIT 1',
        [userId, year]
      );

      if (filingResult.rows.length === 0) {
        return res.status(404).json({ error: 'No tax calculation found for this year' });
      }

      const filing = filingResult.rows[0];

      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          error: 'AI Assistant is not available. OpenAI API key not configured.' 
        });
      }

      const explanationPrompt = `Please explain this tax calculation in simple terms:

Tax Year: ${year}
Total Income: $${filing.total_income}
Total Deductions: $${filing.total_deductions}
Taxable Income: $${filing.taxable_income}
Tax Liability: $${filing.calculated_tax}
Tax Withheld: $${filing.tax_withheld}
Refund/Amount Due: $${filing.refund_or_amount_due}

Please explain:
1. How the taxable income was calculated
2. How the tax liability was determined
3. What the refund/amount due means
4. Any key concepts the user should understand

Keep the explanation clear and educational, but remember you are NOT providing professional tax advice.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: "You are a helpful tax education assistant. Explain tax calculations in simple, clear terms. Always remind users to consult with tax professionals for specific advice." },
          { role: "user", content: explanationPrompt }
        ],
        max_tokens: 400,
        temperature: 0.5,
      });

      const explanation = completion.choices[0].message.content;

      // Log the interaction
      await logAudit(userId, 'AI_EXPLANATION', 'assistant', filing.id, null, {
        year: year,
        explanation_length: explanation.length
      });

      res.json({
        explanation,
        filing,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Tax explanation error:', error);
      res.status(500).json({ error: 'Failed to generate tax explanation' });
    }
  }

  // Suggest deductions based on description
  async suggestDeductions(req, res) {
    try {
      const { description } = req.body;
      const userId = req.user.id;

      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          error: 'AI Assistant is not available. OpenAI API key not configured.' 
        });
      }

      const suggestionPrompt = `Based on this expense description, suggest potential tax deduction categories:

Expense Description: "${description}"

Please suggest:
1. Potential deduction categories (from: charitable_contributions, medical_expenses, mortgage_interest, property_taxes, state_local_taxes, business_expenses, education_expenses, retirement_contributions, other)
2. Brief explanation of why it might qualify
3. Any important considerations or limitations
4. Reminder to consult with a tax professional

Keep suggestions general and educational. Do not provide specific tax advice.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: "You are a helpful tax education assistant. Suggest potential deduction categories based on expense descriptions. Always emphasize that users should consult with tax professionals for specific advice." },
          { role: "user", content: suggestionPrompt }
        ],
        max_tokens: 300,
        temperature: 0.6,
      });

      const suggestions = completion.choices[0].message.content;

      // Log the interaction
      await logAudit(userId, 'AI_SUGGESTION', 'assistant', null, null, {
        description: description.substring(0, 100),
        suggestions_length: suggestions.length
      });

      res.json({
        suggestions,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Deduction suggestion error:', error);
      res.status(500).json({ error: 'Failed to generate deduction suggestions' });
    }
  }
}

module.exports = new AssistantController();
