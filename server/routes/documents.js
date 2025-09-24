const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { authenticateToken } = require('../middlewares/authMiddleware');
const { pool, logAuditEvent } = require('../db/pool');
const Tesseract = require('tesseract.js');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_PATH || './uploads';
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and PDF files are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 // 10MB default
  },
  fileFilter: fileFilter
});

// GET /api/documents - Get all documents for user
const getDocuments = async (req, res) => {
  try {
    const { year } = req.query;
    const userId = req.user.id;

    let query = 'SELECT * FROM documents WHERE user_id = $1';
    let params = [userId];

    if (year) {
      query += ' AND year = $2';
      params.push(parseInt(year));
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ documents: result.rows });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/documents - Upload document
const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { year, category } = req.body;
    const userId = req.user.id;

    if (!year) {
      return res.status(400).json({ error: 'Year is required' });
    }

    // Perform OCR on the uploaded file
    let extractedText = '';
    try {
      if (req.file.mimetype.startsWith('image/')) {
        const { data: { text } } = await Tesseract.recognize(req.file.path, 'eng');
        extractedText = text;
      }
    } catch (ocrError) {
      console.error('OCR error:', ocrError);
      // Continue without OCR text
    }

    // Save document metadata to database
    const result = await pool.query(
      `INSERT INTO documents (user_id, filename, original_name, file_path, file_type, 
       file_size, year, category, extracted_text) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        userId,
        req.file.filename,
        req.file.originalname,
        req.file.path,
        req.file.mimetype,
        req.file.size,
        parseInt(year),
        category || 'other',
        extractedText
      ]
    );

    const document = result.rows[0];

    // Log audit event
    await logAuditEvent(userId, 'CREATE', 'documents', document.id, null, {
      filename: document.filename,
      original_name: document.original_name,
      year: document.year,
      category: document.category
    });

    res.status(201).json({ 
      document,
      message: 'Document uploaded successfully',
      extractedText: extractedText ? 'Text extracted successfully' : 'No text extracted'
    });
  } catch (error) {
    console.error('Upload document error:', error);
    
    // Clean up uploaded file if database save failed
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error cleaning up file:', unlinkError);
      }
    }
    
    res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/documents/:id - Get specific document
const getDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await pool.query(
      'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json({ document: result.rows[0] });
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/documents/:id - Delete document
const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get document info for file cleanup
    const result = await pool.query(
      'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const document = result.rows[0];

    // Delete from database
    await pool.query(
      'DELETE FROM documents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    // Delete file from filesystem
    try {
      await fs.unlink(document.file_path);
    } catch (fileError) {
      console.error('Error deleting file:', fileError);
      // Continue even if file deletion fails
    }

    // Log audit event
    await logAuditEvent(userId, 'DELETE', 'documents', id, {
      filename: document.filename,
      original_name: document.original_name,
      year: document.year,
      category: document.category
    }, null);

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Routes
router.get('/', getDocuments);
router.post('/', upload.single('document'), uploadDocument);
router.get('/:id', getDocument);
router.delete('/:id', deleteDocument);

module.exports = router;