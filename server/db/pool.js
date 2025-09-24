const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// Test database connection
pool.on('connect', () => {
  console.log('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Initialize database with tables
async function initializeDatabase() {
  try {
    // Check if tables exist
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'users'
    `);

    if (result.rows.length === 0) {
      console.log('Creating database tables...');
      await createTables();
      await insertSampleData();
      console.log('Database tables created successfully');
    } else {
      console.log('Database tables already exist');
    }
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
}

async function createTables() {
  const createTablesSQL = `
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      full_name VARCHAR(255) NOT NULL,
      jurisdiction VARCHAR(100) DEFAULT 'US',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Incomes table
    CREATE TABLE IF NOT EXISTS incomes (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      source VARCHAR(255) NOT NULL,
      gross_amount DECIMAL(15,2) NOT NULL,
      tax_withheld DECIMAL(15,2) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Deductions table
    CREATE TABLE IF NOT EXISTS deductions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      type VARCHAR(100) NOT NULL,
      amount DECIMAL(15,2) NOT NULL,
      note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Dependents table
    CREATE TABLE IF NOT EXISTS dependents (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL,
      dob DATE NOT NULL,
      relation VARCHAR(100) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Tax brackets table
    CREATE TABLE IF NOT EXISTS tax_brackets (
      id SERIAL PRIMARY KEY,
      jurisdiction VARCHAR(100) NOT NULL,
      year INTEGER NOT NULL,
      bracket_order INTEGER NOT NULL,
      min_amount DECIMAL(15,2) NOT NULL,
      max_amount DECIMAL(15,2),
      rate DECIMAL(5,4) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Filings table
    CREATE TABLE IF NOT EXISTS filings (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      calculated_tax DECIMAL(15,2) NOT NULL,
      total_income DECIMAL(15,2) NOT NULL,
      total_deductions DECIMAL(15,2) NOT NULL,
      taxable_income DECIMAL(15,2) NOT NULL,
      tax_withheld DECIMAL(15,2) NOT NULL,
      refund_or_due DECIMAL(15,2) NOT NULL,
      status VARCHAR(50) DEFAULT 'draft',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Audit logs table
    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      action VARCHAR(50) NOT NULL,
      table_name VARCHAR(100) NOT NULL,
      record_id INTEGER,
      old_values JSONB,
      new_values JSONB,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Documents table
    CREATE TABLE IF NOT EXISTS documents (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      filename VARCHAR(255) NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      file_path VARCHAR(500) NOT NULL,
      file_type VARCHAR(100) NOT NULL,
      file_size INTEGER NOT NULL,
      year INTEGER NOT NULL,
      category VARCHAR(100),
      extracted_text TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Create indexes for better performance
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_incomes_user_year ON incomes(user_id, year);
    CREATE INDEX IF NOT EXISTS idx_deductions_user_year ON deductions(user_id, year);
    CREATE INDEX IF NOT EXISTS idx_dependents_user_id ON dependents(user_id);
    CREATE INDEX IF NOT EXISTS idx_tax_brackets_jurisdiction_year ON tax_brackets(jurisdiction, year);
    CREATE INDEX IF NOT EXISTS idx_filings_user_year ON filings(user_id, year);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_documents_user_year ON documents(user_id, year);
  `;

  await pool.query(createTablesSQL);
}

async function insertSampleData() {
  // Insert sample tax brackets for US 2024
  const taxBracketsSQL = `
    INSERT INTO tax_brackets (jurisdiction, year, bracket_order, min_amount, max_amount, rate) VALUES
    ('US', 2024, 1, 0, 11000, 0.10),
    ('US', 2024, 2, 11000, 44725, 0.12),
    ('US', 2024, 3, 44725, 95375, 0.22),
    ('US', 2024, 4, 95375, 182050, 0.24),
    ('US', 2024, 5, 182050, 231250, 0.32),
    ('US', 2024, 6, 231250, 578125, 0.35),
    ('US', 2024, 7, 578125, NULL, 0.37)
    ON CONFLICT DO NOTHING;
  `;

  await pool.query(taxBracketsSQL);
}

// Helper function to log audit events
async function logAuditEvent(userId, action, tableName, recordId, oldValues = null, newValues = null) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values) VALUES ($1, $2, $3, $4, $5, $6)',
      [userId, action, tableName, recordId, oldValues, newValues]
    );
  } catch (error) {
    console.error('Error logging audit event:', error);
  }
}

module.exports = {
  pool,
  initializeDatabase,
  logAuditEvent
};