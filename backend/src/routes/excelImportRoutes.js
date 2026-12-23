const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken } = require('../middleware/authMiddleware');
const excelImportService = require('../services/excelImportService');

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

router.use(authenticateToken);

/**
 * Step A: Upload & Parse (.xlsx / .csv) OR Re-classify with updated column mapping / inline edits
 * POST /api/v1/leads/import/preview (and /api/leads/import/preview)
 */
router.post('/preview', upload.single('file'), async (req, res) => {
  try {
    // Branch 1: File uploaded
    if (req.file) {
      let customMapping = null;
      if (req.body?.mapping) {
        try {
          customMapping = typeof req.body.mapping === 'string' ? JSON.parse(req.body.mapping) : req.body.mapping;
        } catch {
          customMapping = null;
        }
      }

      const preview = await excelImportService.previewFile(
        req.tenantId,
        req.file.path,
        req.file.originalname,
        customMapping
      );

      return res.json({ success: true, ...preview });
    }

    // Branch 2: Re-classify already-parsed rows (e.g. column mapping changed or inline edit)
    const { fileName = 'upload.xlsx', rawRows = [], mapping = {}, previewRows = null } = req.body || {};
    if ((!Array.isArray(rawRows) || rawRows.length === 0) && (!Array.isArray(previewRows) || previewRows.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a .xlsx or .csv file.'
      });
    }

    const reclassified = await excelImportService.classifyRows(req.tenantId, rawRows, mapping, previewRows);
    return res.json({
      success: true,
      fileName,
      mapping,
      ...reclassified
    });
  } catch (err) {
    console.error('Excel preview error:', err.message);
    res.status(400).json({ success: false, message: err.message || 'Failed to parse uploaded file.' });
  }
});

/**
 * Step C: Confirm & Save ONLY approved New leads in a DB transaction + record import_batches
 * POST /api/v1/leads/import/confirm (and /api/leads/import/confirm)
 */
router.post('/confirm', async (req, res) => {
  try {
    const result = await excelImportService.confirmImport(req.tenantId, req.user.id, req.body || {});
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    console.error('Excel confirm error:', err.message);
    res.status(400).json({ success: false, message: err.message || 'Failed to confirm Excel import.' });
  }
});

/**
 * List recent Excel import batches for the tenant
 */
router.get('/batches', async (req, res) => {
  try {
    const batches = await excelImportService.getImportBatches(req.tenantId);
    res.json({ success: true, data: batches });
  } catch (err) {
    console.error('Get import batches error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load import history batches.' });
  }
});

module.exports = router;
