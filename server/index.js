const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { validateXmlWithSchema, validateRules } = require('./validation');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { Pool } = require('pg');

const upload = multer({ dest: path.join(__dirname, 'uploads') });

// Postgres connection (set DATABASE_URL in env or Supabase connection string)
const pool = new Pool({ connectionString: process.env.DATABASE_URL || null });

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret';

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(bodyParser.json({ limit: '2mb' }));

app.post('/api/validate', (req, res) => {
  const { xmlText, xsdText, rules, rail, messageType } = req.body;

  if (!xmlText || !xsdText) {
    return res.status(400).json({ success: false, message: 'XML and XSD content are required.' });
  }

  try {
    const schemaResult = validateXmlWithSchema(xmlText, xsdText);
    let ruleResult = { valid: true, errors: [], skipped: true };

    if (schemaResult.valid) {
      ruleResult = validateRules(xmlText, rules || []);
      ruleResult.skipped = false;
    }

    const success = schemaResult.valid && ruleResult.valid;
    res.json({ success, schemaResult, ruleResult, rail: rail || null, messageType: messageType || null });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- Auth helpers ---
async function findUserByEmail(email) {
  if (!pool) return null;
  const { rows } = await pool.query('select * from users where email = $1 limit 1', [email]);
  return rows[0];
}

function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
}

function authenticateJWT(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ message: 'Missing Authorization header' });
  const parts = auth.split(' ');
  if (parts.length !== 2) return res.status(401).json({ message: 'Invalid Authorization header' });
  const token = parts[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin role required' });
  next();
}

// --- Auth endpoints ---
app.post('/api/admin/register', async (req, res) => {
  // Protected by an optional setup token to avoid open registration
  const setupToken = req.body.setupToken || process.env.ADMIN_SETUP_TOKEN;
  if (!setupToken || setupToken !== process.env.ADMIN_SETUP_TOKEN) {
    return res.status(403).json({ message: 'Setup token required to register admin' });
  }
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'email and password required' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query('insert into users (email, role, password_hash) values ($1, $2, $3) returning *', [email, 'admin', hash]);
    const user = result.rows[0];
    res.json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/admin/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'email and password required' });
  try {
    const user = await findUserByEmail(email);
    if (!user || !user.password_hash) return res.status(401).json({ message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
    const token = generateToken(user);
    res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Public endpoints to list rails and active schema/rules
app.get('/api/rails', async (req, res) => {
  try {
    const railsRes = await pool.query('select id, name, description from rails order by name');
    const rails = railsRes.rows;
    for (const r of rails) {
      const msgs = await pool.query('select id, name, description from message_types where rail_id = $1 order by name', [r.id]);
      r.messageTypes = msgs.rows;
    }
    res.json({ rails });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/schema', async (req, res) => {
  const { rail, messageType } = req.query;
  try {
    const railRow = await pool.query('select id from rails where name = $1 limit 1', [rail]);
    if (railRow.rowCount === 0) return res.status(404).json({ message: 'Rail not found' });
    const railId = railRow.rows[0].id;
    const mtRow = await pool.query('select id from message_types where name = $1 and rail_id = $2 limit 1', [messageType, railId]);
    if (mtRow.rowCount === 0) return res.status(404).json({ message: 'Message type not found' });
    const mtId = mtRow.rows[0].id;
    const s = await pool.query('select * from schemas where rail_id=$1 and message_type_id=$2 and is_active=true order by version desc limit 1', [railId, mtId]);
    const r = await pool.query('select * from rules where rail_id=$1 and message_type_id=$2 and is_active=true order by version desc limit 1', [railId, mtId]);
    res.json({ schema: s.rows[0] || null, rules: r.rows[0] || null });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin endpoints to upload schema and rules
app.post('/api/admin/schema', authenticateJWT, requireAdmin, upload.single('xsd'), async (req, res) => {
  const { rail, messageType, version } = req.body;
  const file = req.file;
  if (!file) return res.status(400).json({ message: 'xsd file required' });
  try {
    const xsdText = fs.readFileSync(file.path, 'utf8');
    // find rail and message type ids
    const railRow = await pool.query('select id from rails where name = $1 limit 1', [rail]);
    if (railRow.rowCount === 0) return res.status(404).json({ message: 'Rail not found' });
    const railId = railRow.rows[0].id;
    const mtRow = await pool.query('select id from message_types where name = $1 and rail_id = $2 limit 1', [messageType, railId]);
    if (mtRow.rowCount === 0) return res.status(404).json({ message: 'Message type not found' });
    const mtId = mtRow.rows[0].id;
    const ver = version ? Number(version) : 1;
    const result = await pool.query('insert into schemas (rail_id, message_type_id, version, xsd_text, file_path, created_by, is_active) values ($1,$2,$3,$4,$5,$6,$7) returning *', [railId, mtId, ver, xsdText, file.path, req.user.id, true]);
    res.json({ ok: true, schema: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/admin/rules', authenticateJWT, requireAdmin, upload.single('rulesWorkbook'), async (req, res) => {
  const { rail, messageType, version } = req.body;
  const file = req.file;
  if (!file) return res.status(400).json({ message: 'rules workbook required' });
  try {
    const data = fs.readFileSync(file.path);
    const workbook = XLSX.read(data, { type: 'buffer' });
    const sheet = workbook.Sheets['Rules'];
    if (!sheet) return res.status(400).json({ message: 'Rules sheet not found in workbook' });
    const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    const parsed = jsonRows
      .map((row, index) => {
        const xpath = String(row.XPath || row.xpath || row['XPATH'] || '').trim();
        const type = String(row.Type || row.type || row['TYPE'] || 'required').trim();
        const expected = String(row.Expected || row.expected || row['EXPECTED'] || '').trim();
        const message = String(row.Message || row.message || row['MESSAGE'] || `Rule ${index + 1}`).trim();
        return { xpath, type, expected, message };
      })
      .filter((rule) => rule.xpath.length > 0);

    if (parsed.length === 0) return res.status(400).json({ message: 'No rules found in Rules sheet' });

    const railRow = await pool.query('select id from rails where name = $1 limit 1', [rail]);
    if (railRow.rowCount === 0) return res.status(404).json({ message: 'Rail not found' });
    const railId = railRow.rows[0].id;
    const mtRow = await pool.query('select id from message_types where name = $1 and rail_id = $2 limit 1', [messageType, railId]);
    if (mtRow.rowCount === 0) return res.status(404).json({ message: 'Message type not found' });
    const mtId = mtRow.rows[0].id;
    const ver = version ? Number(version) : 1;
    const result = await pool.query('insert into rules (schema_id, rail_id, message_type_id, version, rules_json, file_path, created_by, is_active) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *', [null, railId, mtId, ver, JSON.stringify(parsed), file.path, req.user.id, true]);
    res.json({ ok: true, rules: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin version management endpoints
app.get('/api/admin/schemas', authenticateJWT, requireAdmin, async (req, res) => {
  const { rail, messageType } = req.query;
  try {
    const railRow = await pool.query('select id from rails where name = $1 limit 1', [rail]);
    if (railRow.rowCount === 0) return res.status(404).json({ message: 'Rail not found' });
    const railId = railRow.rows[0].id;
    const mtRow = await pool.query('select id from message_types where name = $1 and rail_id = $2 limit 1', [messageType, railId]);
    if (mtRow.rowCount === 0) return res.status(404).json({ message: 'Message type not found' });
    const mtId = mtRow.rows[0].id;
    const result = await pool.query('select id, version, is_active, created_at, created_by from schemas where rail_id=$1 and message_type_id=$2 order by version desc', [railId, mtId]);
    res.json({ schemas: result.rows });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/rules', authenticateJWT, requireAdmin, async (req, res) => {
  const { rail, messageType } = req.query;
  try {
    const railRow = await pool.query('select id from rails where name = $1 limit 1', [rail]);
    if (railRow.rowCount === 0) return res.status(404).json({ message: 'Rail not found' });
    const railId = railRow.rows[0].id;
    const mtRow = await pool.query('select id from message_types where name = $1 and rail_id = $2 limit 1', [messageType, railId]);
    if (mtRow.rowCount === 0) return res.status(404).json({ message: 'Message type not found' });
    const mtId = mtRow.rows[0].id;
    const result = await pool.query('select id, version, is_active, created_at, created_by from rules where rail_id=$1 and message_type_id=$2 order by version desc', [railId, mtId]);
    res.json({ rules: result.rows });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/admin/schema/:id/activate', authenticateJWT, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    // First deactivate all schemas for this rail/messageType
    const current = await pool.query('select rail_id, message_type_id from schemas where id=$1', [id]);
    if (current.rowCount === 0) return res.status(404).json({ message: 'Schema not found' });
    const { rail_id, message_type_id } = current.rows[0];
    await pool.query('update schemas set is_active=false where rail_id=$1 and message_type_id=$2', [rail_id, message_type_id]);
    // Then activate the specified schema
    const result = await pool.query('update schemas set is_active=true where id=$1 returning *', [id]);
    res.json({ ok: true, schema: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/admin/rules/:id/activate', authenticateJWT, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    // First deactivate all rules for this rail/messageType
    const current = await pool.query('select rail_id, message_type_id from rules where id=$1', [id]);
    if (current.rowCount === 0) return res.status(404).json({ message: 'Rules not found' });
    const { rail_id, message_type_id } = current.rows[0];
    await pool.query('update rules set is_active=false where rail_id=$1 and message_type_id=$2', [rail_id, message_type_id]);
    // Then activate the specified rules
    const result = await pool.query('update rules set is_active=true where id=$1 returning *', [id]);
    res.json({ ok: true, rules: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/logs', authenticateJWT, requireAdmin, async (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);
  try {
    const result = await pool.query('select id, rail, message_type, schema_version, rules_version, passed, schema_errors, rule_errors, created_at from validation_logs order by created_at desc limit $1 offset $2', [limit, offset]);
    res.json({ logs: result.rows });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.listen(port, () => {
  console.log(`Validator server listening on http://localhost:${port}`);
});
