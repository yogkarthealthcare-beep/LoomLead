const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const archiver = require('archiver');

const ROOT_DIR = path.resolve(__dirname, '../..');
const EXT_DIR = path.join(ROOT_DIR, 'chrome-extension');
const PREBUILT_ZIP = path.join(__dirname, '../../uploads/loomlead-wa-extension.zip');

const EXTENSION_FILES = [
  'manifest.json',
  'popup.html',
  'popup.css',
  'popup.js',
  'background.js',
  'wa_sender.js',
  'README.md'
];

/**
 * Download LoomLead WhatsApp Outreach Chrome Extension (.zip)
 * GET /api/v1/extension/download
 */
router.get('/download', (req, res) => {
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="loomlead-wa-extension.zip"');

  // Stream dynamically from /chrome-extension if available so it is always fresh
  if (fs.existsSync(EXT_DIR)) {
    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', (err) => {
      console.error('Extension archive error:', err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Failed to package extension zip.' });
      }
    });
    archive.pipe(res);

    for (const file of EXTENSION_FILES) {
      const fullPath = path.join(EXT_DIR, file);
      if (fs.existsSync(fullPath)) {
        archive.file(fullPath, { name: file });
      }
    }
    const iconsDir = path.join(EXT_DIR, 'icons');
    if (fs.existsSync(iconsDir)) {
      archive.directory(iconsDir, 'icons');
    }

    const assetsDir = path.join(EXT_DIR, 'assets');
    if (fs.existsSync(assetsDir)) {
      archive.directory(assetsDir, 'assets');
    }

    archive.finalize();
    return;
  }

  if (fs.existsSync(PREBUILT_ZIP)) {
    return res.download(PREBUILT_ZIP, 'loomlead-wa-extension.zip');
  }

  return res.status(404).json({ success: false, message: 'Extension package not found.' });
});

module.exports = router;
