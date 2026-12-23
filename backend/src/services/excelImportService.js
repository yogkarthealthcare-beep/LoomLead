const fs = require('fs');
const csv = require('csv-parser');
const ExcelJS = require('exceljs');
const db = require('../config/db');
const hygieneService = require('./hygieneService');
const scoringQueue = require('./scoringQueue');

class ExcelImportService {
  /**
   * Parse CSV file with UTF-8 BOM stripping on headers
   */
  async parseCSV(filePath) {
    return new Promise((resolve, reject) => {
      const rows = [];
      let headers = [];

      fs.createReadStream(filePath)
        .pipe(
          csv({
            mapHeaders: ({ header }) => String(header || '').replace(/^\uFEFF/, '').trim()
          })
        )
        .on('headers', (hdrs) => {
          headers = hdrs.filter(Boolean);
        })
        .on('data', (row) => {
          const hasAnyValue = Object.values(row).some(v => String(v || '').trim() !== '');
          if (hasAnyValue) {
            rows.push(row);
          }
        })
        .on('end', () => resolve({ headers, rows }))
        .on('error', (err) => reject(err));
    });
  }

  /**
   * Extract clean string value from an ExcelJS cell (handles hyperlinks, numbers, formulas, richText)
   */
  extractCellText(cell) {
    if (!cell || cell.value === null || cell.value === undefined) return '';
    const v = cell.value;
    if (typeof v === 'object') {
      if (v.text) return String(v.text).trim();
      if (v.hyperlink) return String(v.text || v.hyperlink).replace(/^mailto:/i, '').trim();
      if (Array.isArray(v.richText)) return v.richText.map(r => r.text || '').join('').trim();
      if (v.result !== undefined) return String(v.result).trim();
    }
    return String(cell.text || v).trim();
  }

  /**
   * Parse Excel (.xlsx) file safely
   */
  async parseExcel(filePath) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new Error('Uploaded Excel file contains no worksheets.');
    }

    const headers = [];
    const rows = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          const h = this.extractCellText(cell) || `Column_${colNumber}`;
          headers[colNumber - 1] = h;
        });
      } else {
        const rowData = {};
        let hasValue = false;
        headers.forEach((h, idx) => {
          const cell = row.getCell(idx + 1);
          const val = this.extractCellText(cell);
          if (val) hasValue = true;
          rowData[h] = val;
        });
        if (hasValue) {
          rows.push(rowData);
        }
      }
    });

    return { headers: headers.filter(Boolean), rows };
  }

  /**
   * Auto-detect column mapping from header names
   */
  autoDetectMapping(headers = []) {
    const findMatch = (patterns) => {
      for (const p of patterns) {
        const found = headers.find(h => p.test(h.trim().toLowerCase()));
        if (found) return found;
      }
      return '';
    };

    return {
      nameCol: findMatch([
        /^(full\s*name|user\s*name|customer\s*name|lead\s*name|client\s*name|business\s*name|name)$/,
        /(name|customer|client|business)/
      ]),
      phoneCol: findMatch([
        /^(contact\s*number|phone\s*number|mobile\s*number|phone|mobile|contact|number|whatsapp|tel|cell)$/,
        /(phone|mobile|contact|whatsapp|number|tel)/
      ]),
      emailCol: findMatch([
        /^(email\s*id|email\s*address|e-?mail|mail)$/,
        /(email|e-mail|mail)/
      ]),
      companyCol: findMatch([/^(company|company\s*name|organization|org|firm)$/]),
      cityCol: findMatch([/^(city|location|town|area)$/]),
      categoryCol: findMatch([/^(category|industry|niche|segment)$/])
    };
  }

  /**
   * Fetch existing phone and email lookup sets for deduplication within a tenant
   */
  async getTenantLookupSets(client, tenantId) {
    const existingRes = await client.query(
      `SELECT id, normalized_phone, phone, normalized_email, email
       FROM leads
       WHERE tenant_id = $1 AND is_deleted = FALSE`,
      [tenantId]
    );

    const dbPhones = new Map();
    const dbEmails = new Map();

    for (const r of existingRes.rows) {
      const np = r.normalized_phone || hygieneService.normalizePhone(r.phone || '');
      if (np && !dbPhones.has(np)) {
        dbPhones.set(np, r);
      }
      const ne = r.normalized_email || hygieneService.normalizeEmail(r.email || '');
      if (ne && !dbEmails.has(ne)) {
        dbEmails.set(ne, r);
      }
    }

    return { dbPhones, dbEmails };
  }

  /**
   * Classify raw or pre-mapped rows into New / Duplicate / Invalid without writing to DB
   */
  async classifyRows(tenantId, rawRows = [], mapping = {}, preEditedRows = null) {
    const { dbPhones, dbEmails } = await this.getTenantLookupSets(db, tenantId);
    const seenPhonesInFile = new Set();
    const seenEmailsInFile = new Set();

    const previewRows = [];
    let validNew = 0;
    let duplicates = 0;
    let invalid = 0;

    const sourceList = Array.isArray(preEditedRows) && preEditedRows.length > 0 ? preEditedRows : rawRows;

    for (let i = 0; i < sourceList.length; i++) {
      const src = sourceList[i];
      const isDirectEdited = Array.isArray(preEditedRows) && preEditedRows.length > 0;

      const name = isDirectEdited
        ? String(src.name || '').trim()
        : String((mapping.nameCol ? src[mapping.nameCol] : '') || '').trim();
      const rawPhone = isDirectEdited
        ? String(src.phone || '').trim()
        : String((mapping.phoneCol ? src[mapping.phoneCol] : '') || '').trim();
      const rawEmail = isDirectEdited
        ? String(src.email || '').trim()
        : String((mapping.emailCol ? src[mapping.emailCol] : '') || '').trim();
      const company = isDirectEdited
        ? String(src.company_name || '').trim()
        : String((mapping.companyCol ? src[mapping.companyCol] : '') || '').trim();
      const city = isDirectEdited
        ? String(src.city || '').trim()
        : String((mapping.cityCol ? src[mapping.cityCol] : '') || '').trim();
      const category = isDirectEdited
        ? String(src.category || '').trim()
        : String((mapping.categoryCol ? src[mapping.categoryCol] : '') || '').trim();

      const normPhone = hygieneService.normalizePhone(rawPhone);
      const normEmail = hygieneService.normalizeEmail(rawEmail);

      let status = 'new';
      let duplicateSource = null;
      let reason = 'Ready to save';

      // Validation: must have at least a valid phone OR a valid email
      if (!normPhone && !normEmail) {
        status = 'invalid';
        reason = 'Missing valid phone number & email';
        invalid++;
      } else if (normPhone && dbPhones.has(normPhone)) {
        status = 'duplicate';
        duplicateSource = 'db';
        reason = 'Phone already exists in CRM';
        duplicates++;
      } else if (normPhone && seenPhonesInFile.has(normPhone)) {
        status = 'duplicate';
        duplicateSource = 'file';
        reason = 'Duplicate phone in uploaded file';
        duplicates++;
      } else if (!normPhone && normEmail && dbEmails.has(normEmail)) {
        status = 'duplicate';
        duplicateSource = 'db';
        reason = 'Email already exists in CRM';
        duplicates++;
      } else if (!normPhone && normEmail && seenEmailsInFile.has(normEmail)) {
        status = 'duplicate';
        duplicateSource = 'file';
        reason = 'Duplicate email in uploaded file';
        duplicates++;
      } else {
        status = 'new';
        reason = 'New lead (Ready to save)';
        validNew++;
        if (normPhone) seenPhonesInFile.add(normPhone);
        if (normEmail) seenEmailsInFile.add(normEmail);
      }

      previewRows.push({
        rowIndex: src.rowIndex || i + 1,
        name: name || company || (normEmail ? normEmail.split('@')[0] : 'Lead #' + (i + 1)),
        phone: rawPhone,
        normalized_phone: normPhone,
        email: rawEmail,
        normalized_email: normEmail,
        company_name: company || name || 'N/A',
        city: city || '',
        category: category || 'Business & Commercial',
        status,
        duplicateSource,
        reason,
        selected: isDirectEdited && src.selected !== undefined ? (status === 'new' ? !!src.selected : false) : status === 'new'
      });
    }

    return {
      total: previewRows.length,
      validNew,
      duplicates,
      invalid,
      previewRows
    };
  }

  /**
   * Step A: Parse uploaded .xlsx or .csv file + auto-detect columns + classify rows (no DB writes)
   */
  async previewFile(tenantId, filePath, originalName, customMapping = null) {
    try {
      const lower = (originalName || '').toLowerCase();
      let parsed;

      if (lower.endsWith('.csv')) {
        parsed = await this.parseCSV(filePath);
      } else if (lower.endsWith('.xlsx')) {
        parsed = await this.parseExcel(filePath);
      } else {
        throw new Error('Unsupported file format. Please upload a .xlsx or .csv file.');
      }

      const headers = parsed.headers || (parsed.rows[0] ? Object.keys(parsed.rows[0]) : []);
      const mapping = customMapping || this.autoDetectMapping(headers);
      const classified = await this.classifyRows(tenantId, parsed.rows, mapping);

      return {
        fileName: originalName,
        headers,
        mapping,
        rawRows: parsed.rows,
        ...classified
      };
    } finally {
      // Remove temporary uploaded file safely
      if (filePath && fs.existsSync(filePath)) {
        fs.unlink(filePath, () => {});
      }
    }
  }

  /**
   * Step C: Confirm & save ONLY approved New leads inside a transaction + record import_batch
   */
  async confirmImport(tenantId, userId, payload) {
    const { fileName = 'excel_import.xlsx', rows = [], totalRows = 0 } = payload;

    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('No rows provided for import.');
    }

    const client = await db.pool.connect();
    const createdLeadIds = [];
    const createdLeads = [];

    try {
      await client.query('BEGIN');

      // 1. Insert import_batches header record
      const batchRes = await client.query(
        `INSERT INTO import_batches (tenant_id, user_id, file_name, total_rows, new_saved, duplicates_skipped, invalid_rows)
         VALUES ($1, $2, $3, $4, 0, 0, 0)
         RETURNING id`,
        [tenantId, userId || null, fileName, parseInt(totalRows, 10) || rows.length]
      );
      const batchId = batchRes.rows[0].id;

      // 2. Load current DB leads for transactional duplicate verification
      const { dbPhones, dbEmails } = await this.getTenantLookupSets(client, tenantId);
      const seenPhonesInTx = new Set();
      const seenEmailsInTx = new Set();

      let savedNew = 0;
      let duplicatesSkipped = 0;
      let invalidSkipped = 0;

      for (const item of rows) {
        const normPhone = hygieneService.normalizePhone(item.phone || '');
        const normEmail = hygieneService.normalizeEmail(item.email || '');

        // Skip invalid rows
        if (!normPhone && !normEmail) {
          invalidSkipped++;
          continue;
        }

        // Check DB & in-batch duplicates
        let existingMatch = null;
        if (normPhone && dbPhones.has(normPhone)) {
          existingMatch = dbPhones.get(normPhone);
        } else if (normPhone && seenPhonesInTx.has(normPhone)) {
          duplicatesSkipped++;
          continue;
        } else if (!normPhone && normEmail && dbEmails.has(normEmail)) {
          existingMatch = dbEmails.get(normEmail);
        } else if (!normPhone && normEmail && seenEmailsInTx.has(normEmail)) {
          duplicatesSkipped++;
          continue;
        }

        if (existingMatch) {
          duplicatesSkipped++;
          // Optionally fill missing email if existing lead has none (never overwrite status or notes)
          if (normEmail && !existingMatch.email) {
            await client.query(
              `UPDATE leads
               SET email = $1, normalized_email = $2, updated_at = CURRENT_TIMESTAMP
               WHERE id = $3 AND tenant_id = $4 AND (email IS NULL OR TRIM(email) = '')`,
              [normEmail, normEmail, existingMatch.id, tenantId]
            );
            existingMatch.email = normEmail;
          }
          continue;
        }

        // Skip rows unchecked by user (unless marked invalid/duplicate already)
        if (item.selected === false || item.status === 'invalid' || item.status === 'duplicate') {
          if (item.status === 'duplicate') duplicatesSkipped++;
          else if (item.status === 'invalid') invalidSkipped++;
          continue;
        }

        const leadName = String(item.name || item.company_name || (normEmail ? normEmail.split('@')[0] : 'Excel Lead')).trim();
        const companyName = String(item.company_name || leadName || 'N/A').trim();
        const city = String(item.city || 'India').trim();
        const category = String(item.category || 'Business & Commercial').trim();

        const insertRes = await client.query(
          `INSERT INTO leads
           (tenant_id, name, phone, email, normalized_email, company_name, category, city,
            source, sources, status, score, assigned_to_user_id, normalized_phone, import_batch_id, last_seen_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Excel Import', ARRAY['Excel Import'], 'New', 'Warm', $9, $10, $11, CURRENT_TIMESTAMP)
           RETURNING *`,
          [
            tenantId,
            leadName,
            item.phone || '',
            normEmail || null,
            normEmail || null,
            companyName,
            category,
            city,
            userId || null,
            normPhone || null,
            batchId
          ]
        );

        const created = insertRes.rows[0];
        savedNew++;
        createdLeadIds.push(created.id);
        createdLeads.push(created);

        if (normPhone) seenPhonesInTx.add(normPhone);
        if (normEmail) seenEmailsInTx.add(normEmail);
      }

      // 3. Update final counts in import_batches
      await client.query(
        `UPDATE import_batches
         SET new_saved = $1, duplicates_skipped = $2, invalid_rows = $3
         WHERE id = $4`,
        [savedNew, duplicatesSkipped, invalidSkipped, batchId]
      );

      await client.query('COMMIT');

      // Enqueue scoring and webhooks asynchronously after commit
      for (const lead of createdLeads) {
        scoringQueue.enqueue(tenantId, lead.id);
      }

      return {
        savedNew,
        duplicatesSkipped,
        invalidSkipped,
        batchId,
        leads: createdLeads,
        message: `${savedNew} new leads imported from Excel, ${duplicatesSkipped} duplicates skipped.`
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getImportBatches(tenantId, limit = 20) {
    const res = await db.query(
      `SELECT b.*, u.name AS imported_by_name
       FROM import_batches b
       LEFT JOIN users u ON b.user_id = u.id
       WHERE b.tenant_id = $1
       ORDER BY b.imported_at DESC
       LIMIT $2`,
      [tenantId, limit]
    );
    return res.rows;
  }
}

module.exports = new ExcelImportService();
