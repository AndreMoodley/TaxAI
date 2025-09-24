const { pool } = require('../db/pool');

/**
 * Calculate tax liability using progressive tax brackets
 * This is a deterministic calculation based on tax brackets
 */
class TaxCalculator {
  constructor() {
    this.standardDeduction = {
      'US': {
        2024: 14600, // Single filer
        2023: 13850
      }
    };
  }

  /**
   * Get tax brackets for a specific jurisdiction and year
   */
  async getTaxBrackets(jurisdiction, year) {
    try {
      const result = await pool.query(
        'SELECT * FROM tax_brackets WHERE jurisdiction = $1 AND year = $2 ORDER BY bracket_order',
        [jurisdiction, year]
      );
      return result.rows;
    } catch (error) {
      console.error('Error fetching tax brackets:', error);
      throw new Error('Failed to fetch tax brackets');
    }
  }

  /**
   * Calculate tax using progressive brackets
   */
  calculateProgressiveTax(taxableIncome, brackets) {
    let totalTax = 0;
    let remainingIncome = taxableIncome;

    for (const bracket of brackets) {
      if (remainingIncome <= 0) break;

      const bracketMin = parseFloat(bracket.min_amount);
      const bracketMax = bracket.max_amount ? parseFloat(bracket.max_amount) : Infinity;
      const bracketRate = parseFloat(bracket.rate);

      // Calculate income in this bracket
      const incomeInBracket = Math.min(
        remainingIncome,
        Math.max(0, bracketMax - bracketMin)
      );

      if (incomeInBracket > 0) {
        const taxInBracket = incomeInBracket * bracketRate;
        totalTax += taxInBracket;
        remainingIncome -= incomeInBracket;
      }
    }

    return Math.round(totalTax * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Get standard deduction for jurisdiction and year
   */
  getStandardDeduction(jurisdiction, year, filingStatus = 'single') {
    const deductions = this.standardDeduction[jurisdiction];
    if (!deductions || !deductions[year]) {
      return 0;
    }

    // For now, we'll use single filer deduction
    // In a full implementation, you'd have different amounts for different filing statuses
    return deductions[year];
  }

  /**
   * Calculate total income for a user in a given year
   */
  async calculateTotalIncome(userId, year) {
    try {
      const result = await pool.query(
        'SELECT SUM(gross_amount) as total_income, SUM(tax_withheld) as total_withheld FROM incomes WHERE user_id = $1 AND year = $2',
        [userId, year]
      );

      return {
        totalIncome: parseFloat(result.rows[0].total_income || 0),
        totalWithheld: parseFloat(result.rows[0].total_withheld || 0)
      };
    } catch (error) {
      console.error('Error calculating total income:', error);
      throw new Error('Failed to calculate total income');
    }
  }

  /**
   * Calculate total deductions for a user in a given year
   */
  async calculateTotalDeductions(userId, year) {
    try {
      const result = await pool.query(
        'SELECT SUM(amount) as total_deductions FROM deductions WHERE user_id = $1 AND year = $2',
        [userId, year]
      );

      return parseFloat(result.rows[0].total_deductions || 0);
    } catch (error) {
      console.error('Error calculating total deductions:', error);
      throw new Error('Failed to calculate total deductions');
    }
  }

  /**
   * Get dependent count for a user
   */
  async getDependentCount(userId) {
    try {
      const result = await pool.query(
        'SELECT COUNT(*) as dependent_count FROM dependents WHERE user_id = $1',
        [userId]
      );

      return parseInt(result.rows[0].dependent_count || 0);
    } catch (error) {
      console.error('Error getting dependent count:', error);
      throw new Error('Failed to get dependent count');
    }
  }

  /**
   * Main tax calculation function
   */
  async calculateTax(userId, year, jurisdiction = 'US') {
    try {
      // Get all financial data
      const { totalIncome, totalWithheld } = await this.calculateTotalIncome(userId, year);
      const totalDeductions = await this.calculateTotalDeductions(userId, year);
      const dependentCount = await this.getDependentCount(userId);

      // Get standard deduction
      const standardDeduction = this.getStandardDeduction(jurisdiction, year);

      // Calculate taxable income
      const totalDeductionsWithStandard = Math.max(totalDeductions, standardDeduction);
      const taxableIncome = Math.max(0, totalIncome - totalDeductionsWithStandard);

      // Get tax brackets
      const taxBrackets = await this.getTaxBrackets(jurisdiction, year);

      if (taxBrackets.length === 0) {
        throw new Error(`No tax brackets found for ${jurisdiction} ${year}`);
      }

      // Calculate tax liability
      const taxLiability = this.calculateProgressiveTax(taxableIncome, taxBrackets);

      // Calculate refund or amount due
      const refundOrDue = totalWithheld - taxLiability;

      // Prepare detailed breakdown
      const breakdown = {
        totalIncome,
        totalDeductions,
        standardDeduction,
        deductionUsed: totalDeductionsWithStandard,
        taxableIncome,
        taxLiability,
        totalWithheld,
        refundOrDue,
        dependentCount,
        brackets: taxBrackets.map(bracket => ({
          min: parseFloat(bracket.min_amount),
          max: bracket.max_amount ? parseFloat(bracket.max_amount) : null,
          rate: parseFloat(bracket.rate),
          ratePercent: `${(parseFloat(bracket.rate) * 100).toFixed(1)}%`
        }))
      };

      return {
        success: true,
        year,
        jurisdiction,
        breakdown,
        summary: {
          totalIncome: totalIncome.toFixed(2),
          taxableIncome: taxableIncome.toFixed(2),
          taxLiability: taxLiability.toFixed(2),
          totalWithheld: totalWithheld.toFixed(2),
          refundOrDue: refundOrDue.toFixed(2),
          isRefund: refundOrDue > 0
        }
      };
    } catch (error) {
      console.error('Tax calculation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Save tax calculation to database
   */
  async saveTaxCalculation(userId, year, calculation) {
    try {
      const { breakdown } = calculation;
      
      // Check if filing already exists
      const existingFiling = await pool.query(
        'SELECT id FROM filings WHERE user_id = $1 AND year = $2',
        [userId, year]
      );

      if (existingFiling.rows.length > 0) {
        // Update existing filing
        await pool.query(
          `UPDATE filings SET 
           calculated_tax = $3, total_income = $4, total_deductions = $5, 
           taxable_income = $6, tax_withheld = $7, refund_or_due = $8, 
           updated_at = CURRENT_TIMESTAMP 
           WHERE user_id = $1 AND year = $2`,
          [
            userId, year, breakdown.taxLiability, breakdown.totalIncome,
            breakdown.totalDeductions, breakdown.taxableIncome, 
            breakdown.totalWithheld, breakdown.refundOrDue
          ]
        );
      } else {
        // Create new filing
        await pool.query(
          `INSERT INTO filings (user_id, year, calculated_tax, total_income, 
           total_deductions, taxable_income, tax_withheld, refund_or_due) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            userId, year, breakdown.taxLiability, breakdown.totalIncome,
            breakdown.totalDeductions, breakdown.taxableIncome,
            breakdown.totalWithheld, breakdown.refundOrDue
          ]
        );
      }

      return true;
    } catch (error) {
      console.error('Error saving tax calculation:', error);
      throw new Error('Failed to save tax calculation');
    }
  }
}

module.exports = new TaxCalculator();