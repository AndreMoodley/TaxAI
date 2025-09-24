const sqlite3 = require('sqlite3').verbose();
const path = require('path');
require('dotenv').config();

// Create database file path
const dbPath = path.join(__dirname, '..', 'taxai.db');

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Initialize database with tables
async function initializeDatabase() {
  try {
    console.log('Creating database tables...');
    await createTables();
    await insertSampleData();
    console.log('Database tables created successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
}

function createTables() {
  return new Promise((resolve, reject) => {
    const createTablesSQL = `
      -- Users table
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        jurisdiction TEXT DEFAULT 'US',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Incomes table
      CREATE TABLE IF NOT EXISTS incomes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        year INTEGER NOT NULL,
        source TEXT NOT NULL,
        gross_amount REAL NOT NULL,
        tax_withheld REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      -- Deductions table
      CREATE TABLE IF NOT EXISTS deductions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        year INTEGER NOT NULL,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        note TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      -- Dependents table
      CREATE TABLE IF NOT EXISTS dependents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        dob DATE NOT NULL,
        relation TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      -- Tax brackets table
      CREATE TABLE IF NOT EXISTS tax_brackets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        jurisdiction TEXT NOT NULL,
        year INTEGER NOT NULL,
        bracket_order INTEGER NOT NULL,
        min_amount REAL NOT NULL,
        max_amount REAL,
        rate REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Filings table
      CREATE TABLE IF NOT EXISTS filings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        year INTEGER NOT NULL,
        calculated_tax REAL NOT NULL,
        total_income REAL NOT NULL,
        total_deductions REAL NOT NULL,
        taxable_income REAL NOT NULL,
        tax_withheld REAL NOT NULL,
        refund_or_due REAL NOT NULL,
        status TEXT DEFAULT 'draft',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      -- Audit logs table
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id INTEGER,
        old_values TEXT,
        new_values TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      -- Documents table
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        year INTEGER NOT NULL,
        category TEXT,
        extracted_text TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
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

    db.exec(createTablesSQL, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

function insertSampleData() {
  return new Promise((resolve, reject) => {
    const taxBracketsSQL = `
      INSERT OR IGNORE INTO tax_brackets (jurisdiction, year, bracket_order, min_amount, max_amount, rate) VALUES
      ('US', 2024, 1, 0, 11000, 0.10),
      ('US', 2024, 2, 11000, 44725, 0.12),
      ('US', 2024, 3, 44725, 95375, 0.22),
      ('US', 2024, 4, 95375, 182050, 0.24),
      ('US', 2024, 5, 182050, 231250, 0.32),
      ('US', 2024, 6, 231250, 578125, 0.35),
      ('US', 2024, 7, 578125, NULL, 0.37);
    `;

    db.exec(taxBracketsSQL, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

// Helper function to log audit events
async function logAuditEvent(userId, action, tableName, recordId, oldValues = null, newValues = null) {
  return new Promise((resolve, reject) => {
    const sql = 'INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)';
    db.run(sql, [userId, action, tableName, recordId, JSON.stringify(oldValues), JSON.stringify(newValues)], function(err) {
      if (err) {
        console.error('Error logging audit event:', err);
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

// Wrapper functions to match PostgreSQL interface
const pool = {
  query: (text, params = []) => {
    return new Promise((resolve, reject) => {
      if (text.trim().toLowerCase().startsWith('select')) {
        db.all(text, params, (err, rows) => {
          if (err) {
            reject(err);
          } else {
            resolve({ rows });
          }
        });
      } else {
        db.run(text, params, function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ 
              rows: [], 
              rowCount: this.changes,
              insertId: this.lastID 
            });
          }
        });
      }
    });
  }
};

module.exports = {
  pool,
  initializeDatabase,
  logAuditEvent
};
