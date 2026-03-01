/**
 * Choose Your Game Mode - Backend Server
 * DKT Zambia × Kiss Condoms
 * 
 * Stack: Node.js + Express
 * Run: node server.js
 * Port: 3000 (or process.env.PORT)
 */

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// ===== MIDDLEWARE =====
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// CORS headers for development
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Request logger
app.use((req, res, next) => {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${req.method} ${req.url}`);
  next();
});

// ===== DATA STORE (simple JSON file - replace with DB in production) =====
const DATA_FILE = path.join(__dirname, 'data', 'submissions.json');

function ensureDataDir() {
  const dir = path.join(__dirname, 'data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

function readSubmissions() {
  ensureDataDir();
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return []; }
}

function saveSubmission(data) {
  ensureDataDir();
  const submissions = readSubmissions();
  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    timestamp: new Date().toISOString(),
    ...data
  };
  submissions.push(entry);
  fs.writeFileSync(DATA_FILE, JSON.stringify(submissions, null, 2));
  return entry;
}

// ===== ROUTES =====

// Serve main app
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ---- Contact Form Submission ----
app.post('/api/contact', (req, res) => {
  const { name, contact, topic, message, ageGroup } = req.body;

  // Basic validation
  if (!name || !contact || !message) {
    return res.status(400).json({
      success: false,
      error: 'Please provide name, contact, and message.'
    });
  }

  if (message.length > 5000) {
    return res.status(400).json({ success: false, error: 'Message too long.' });
  }

  const entry = saveSubmission({
    type: 'contact',
    name: name.substring(0, 100),
    contact: contact.substring(0, 200),
    topic: topic || 'General',
    message: message.substring(0, 5000),
    ageGroup: ageGroup || 'Not specified'
  });

  console.log(`[Contact] New submission from: ${entry.name} | Topic: ${entry.topic}`);

  res.json({
    success: true,
    message: 'Thank you! We\'ll respond within 48 hours.',
    ref: entry.id
  });
});

// ---- Health Pro Form Submission ----
app.post('/api/pro-contact', (req, res) => {
  const { firstName, lastName, email, organization, interest, message } = req.body;

  if (!firstName || !email || !message) {
    return res.status(400).json({
      success: false,
      error: 'Please provide first name, email, and message.'
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address.' });
  }

  const entry = saveSubmission({
    type: 'health-pro',
    firstName: firstName.substring(0, 100),
    lastName: lastName?.substring(0, 100) || '',
    email: email.substring(0, 200),
    organization: organization?.substring(0, 200) || '',
    interest: interest || 'General',
    message: message.substring(0, 5000)
  });

  console.log(`[Health Pro] New submission: ${entry.firstName} ${entry.lastName} | ${entry.email}`);

  res.json({
    success: true,
    message: 'Message received. Our team will contact you within 48 hours.',
    ref: entry.id
  });
});

// ---- Chat Assistant (placeholder - integrate AI API here) ----
app.post('/api/chat', (req, res) => {
  const { message } = req.body;

  if (!message || message.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Message is empty.' });
  }

  // TODO: Integrate with OpenAI / Anthropic Claude API for real responses
  // Example integration point:
  // const response = await callClaudeAPI(message, SRH_SYSTEM_PROMPT);

  const HEALTH_KEYWORDS = ['condom', 'hiv', 'sti', 'pregnancy', 'contraception', 'pill', 'injection', 'depo', 'period', 'puberty', 'consent'];
  const msgLower = message.toLowerCase();
  const isHealthQuery = HEALTH_KEYWORDS.some(kw => msgLower.includes(kw));

  const response = isHealthQuery
    ? `Thanks for your health question! Our AI assistant is being configured for full responses. In the meantime, please browse the relevant mode on our platform, or contact us directly using the contact form for personalized guidance. Remember: always consult a licensed healthcare provider for personal medical advice.`
    : `Hello! I'm the Kiss Condoms Health Assistant. I'm here to help with sexual and reproductive health questions. For immediate assistance, please use our contact form or visit your nearest health clinic.`;

  // Log (anonymized) for quality improvement
  saveSubmission({
    type: 'chat',
    messageLength: message.length,
    isHealthRelated: isHealthQuery,
    timestamp: new Date().toISOString()
  });

  res.json({ success: true, response });
});

// ---- Quiz Results Tracking ----
app.post('/api/quiz-result', (req, res) => {
  const { mode, score, total } = req.body;

  if (!mode || score === undefined || !total) {
    return res.status(400).json({ success: false, error: 'Missing quiz data.' });
  }

  saveSubmission({
    type: 'quiz',
    mode,
    score: parseInt(score),
    total: parseInt(total),
    percentage: Math.round((parseInt(score) / parseInt(total)) * 100)
  });

  res.json({ success: true });
});

// ---- Analytics Endpoint ----
app.post('/api/analytics', (req, res) => {
  const { event, page, data } = req.body;
  // In production, send to Google Analytics, Mixpanel, etc.
  console.log(`[Analytics] Event: ${event} | Page: ${page}`);
  res.json({ success: true });
});

// ---- Resource Download Tracking ----
app.post('/api/download', (req, res) => {
  const { resource } = req.body;
  console.log(`[Download] Resource requested: ${resource}`);
  saveSubmission({ type: 'download', resource });
  res.json({ success: true });
});

// ---- Health Check ----
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    platform: 'Choose Your Game Mode',
    partner: 'DKT Zambia × Kiss Condoms',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// ---- Admin: View Submissions (protect in production with auth) ----
app.get('/api/admin/submissions', (req, res) => {
  // TODO: Add authentication middleware before exposing this
  const submissions = readSubmissions();
  res.json({
    total: submissions.length,
    byType: submissions.reduce((acc, s) => {
      acc[s.type] = (acc[s.type] || 0) + 1;
      return acc;
    }, {}),
    // Remove for production or add auth:
    recent: submissions.slice(-20)
  });
});

// ===== 404 HANDLER =====
app.use((req, res) => {
  res.status(404).json({ error: 'Not found', message: 'This API endpoint does not exist.' });
});

// ===== ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(500).json({ error: 'Server error', message: 'Something went wrong. Please try again.' });
});

// ===== START SERVER =====
ensureDataDir();
app.listen(PORT, () => {
  console.log('');
  console.log('  🎮 Choose Your Game Mode - Server Started');
  console.log('  ─────────────────────────────────────────');
  console.log(`  🌐 Platform:  http://localhost:${PORT}`);
  console.log(`  🩺 Health:    http://localhost:${PORT}/api/health`);
  console.log(`  📊 Admin:     http://localhost:${PORT}/api/admin/submissions`);
  console.log('  ─────────────────────────────────────────');
  console.log('  DKT Zambia × Kiss Condoms');
  console.log('  #ChooseYourGameMode #ReadyToPlay');
  console.log('');
});

module.exports = app;
