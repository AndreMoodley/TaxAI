const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const Tesseract = require('tesseract.js');
const { pool, logAudit } = require('../db/pool');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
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
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 // 10MB default
  }
});

class DocumentController {
  // Get all documents for a user
  async getDocuments(req, res) {
    try {
      const userId = req.user.id;

      const result = await pool.query(
        'SELECT * FROM documents WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );

      res.json({ documents: result.rows });
    } catch (error) {
      console.error('Get documents error:', error);
      res.status(500).json({ error: 'Failed to fetch documents' });
    }
  }

  // Upload document with OCR processing
  async uploadDocument(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const userId = req.user.id;
      const { documentType } = req.body;
      const file = req.file;

      // Process OCR for images
      let extractedText = '';
      if (file.mimetype.startsWith('image/')) {
        try {
          const { data: { text } } = await Tesseract.recognize(file.path, 'eng');
          extractedText = text;
        } catch (ocrError) {
          console.error('OCR processing error:', ocrError);
          // Continue without OCR text
        }
      }

      // Save document metadata to database
      const result = await pool.query(
        `INSERT INTO documents (user_id, filename, original_name, file_path, file_size, 
         mime_type, document_type, extracted_text, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [
          userId,
          file.filename,
          file.originalname,
          file.path,
          file.size,
          file.mimetype,
          documentType || 'other',
          extractedText,
          JSON.stringify({
            uploadedAt: new Date().toISOString(),
            ocrProcessed: file.mimetype.startsWith('image/')
          })
        ]
      );

      const document = result.rows[0];

      // Log audit
      await logAudit(userId, 'CREATE', 'documents', document.id, null, {
        filename: document.filename,
        original_name: document.original_name,
        document_type: document.document_type,
        file_size: document.file_size
      });

      res.status(201).json({
        document: {
          id: document.id,
          filename: document.filename,
          originalName: document.original_name,
          fileSize: document.file_size,
          mimeType: document.mime_type,
          documentType: document.document_type,
          extractedText: document.extracted_text,
          createdAt: document.created_at
        }
      });
    } catch (error) {
      console.error('Upload document error:', error);
      
      // Clean up uploaded file if database save failed
      if (req.file) {
        try {
          await fs.unlink(req.file.path);
        } catch (unlinkError) {
          console.error('Failed to clean up uploaded file:', unlinkError);
        }
      }
      
      res.status(500).json({ error: 'Failed to upload document' });
    }
  }

  // Get document by ID
  async getDocument(req, res) {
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

      const document = result.rows[0];
      res.json({ document });
    } catch (error) {
      console.error('Get document error:', error);
      res.status(500).json({ error: 'Failed to fetch document' });
    }
  }

  // Download document file
  async downloadDocument(req, res) {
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

      const document = result.rows[0];
      const filePath = document.file_path;

      // Check if file exists
      try {
        await fs.access(filePath);
      } catch (error) {
        return res.status(404).json({ error: 'File not found on disk' });
      }

      // Set appropriate headers
      res.setHeader('Content-Disposition', `attachment; filename="${document.original_name}"`);
      res.setHeader('Content-Type', document.mime_type);

      // Stream the file
      const fileStream = require('fs').createReadStream(filePath);
      fileStream.pipe(res);
    } catch (error) {
      console.error('Download document error:', error);
      res.status(500).json({ error: 'Failed to download document' });
    }
  }

  // Delete document
  async deleteDocument(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Get document info
      const result = await pool.query(
        'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
        [id, userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Document not found' });
      }

      const document = result.rows[0];

      // Delete file from disk
      try {
        await fs.unlink(document.file_path);
      } catch (error) {
        console.error('Failed to delete file from disk:', error);
        // Continue with database deletion even if file deletion fails
      }

      // Delete from database
      await pool.query('DELETE FROM documents WHERE id = $1 AND user_id = $2', [id, userId]);

      // Log audit
      await logAudit(userId, 'DELETE', 'documents', id, {
        filename: document.filename,
        original_name: document.original_name
      }, null);

      res.json({ message: 'Document deleted successfully' });
    } catch (error) {
      console.error('Delete document error:', error);
      res.status(500).json({ error: 'Failed to delete document' });
    }
  }

  // Update document metadata
  async updateDocument(req, res) {
    try {
      const { id } = req.params;
      const { documentType, extractedText } = req.body;
      const userId = req.user.id;

      // Get current values for audit
      const currentResult = await pool.query(
        'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
        [id, userId]
      );

      if (currentResult.rows.length === 0) {
        return res.status(404).json({ error: 'Document not found' });
      }

      const oldValues = currentResult.rows[0];

      // Update document
      const result = await pool.query(
        'UPDATE documents SET document_type = COALESCE($1, document_type), extracted_text = COALESCE($2, extracted_text) WHERE id = $3 AND user_id = $4 RETURNING *',
        [documentType, extractedText, id, userId]
      );

      const updatedDocument = result.rows[0];

      // Log audit
      await logAudit(userId, 'UPDATE', 'documents', id, oldValues, {
        document_type: updatedDocument.document_type,
        extracted_text: updatedDocument.extracted_text
      });

      res.json({ document: updatedDocument });
    } catch (error) {
      console.error('Update document error:', error);
      res.status(500).json({ error: 'Failed to update document' });
    }
  }
}

module.exports = {
  documentController: new DocumentController(),
  upload
};
