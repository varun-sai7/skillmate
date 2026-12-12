const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { sendOtp } = require('../utils/email');

const router = express.Router();
const EMAIL_RE = /^am\.[a-z]+\.[a-z0-9]{6,}@am\.students\.amrita\.edu$/;

function departmentFromEmail(email) {
  const m = email.split('@')[0].match(/^am\.[a-z]+\.[a-z]\d([a-z]+)\d{5}$/);
  return m ? m[1].toUpperCase() : null;
}

function makeToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { password, name } = req.body;

    if (!EMAIL_RE.test(email))
      return res.status(400).json({ error: 'Use your official Amrita student email.' });
    if (!name || !name.trim())
      return res.status(400).json({ error: 'Name is required.' });
    if (!password || password.length < 8)
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const existing = await pool.query('SELECT id, is_verified FROM users WHERE email = $1', [email]);
    if (existing.rows[0] && existing.rows[0].is_verified)
      return res.status(409).json({ error: 'An account with this email already exists.' });

    const hash = await bcrypt.hash(password, 10);
    const department = departmentFromEmail(email);

    if (existing.rows.length) {
      await pool.query(
        'UPDATE users SET password_hash = $1, name = $2, department = $3 WHERE email = $4',
        [hash, name.trim(), department, email]
      );
    } else {
      await pool.query(
        'INSERT INTO users (email, password_hash, name, department) VALUES ($1, $2, $3, $4)',
        [email, hash, name.trim(), department]
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    await pool.query('DELETE FROM otp_codes WHERE email = $1', [email]);
    await pool.query(
      "INSERT INTO otp_codes (email, code, expires_at) VALUES ($1, $2, NOW() + INTERVAL '10 minutes')",
      [email, code]
    );
    await sendOtp(email, code);

    res.status(201).json({ message: 'OTP sent. Check your email.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// POST /api/auth/verify
router.post('/verify', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const code = String(req.body.code || '').trim();

    const otp = await pool.query(
      'SELECT id FROM otp_codes WHERE email = $1 AND code = $2 AND expires_at > NOW()',
      [email, code]
    );
    if (!otp.rows.length)
      return res.status(400).json({ error: 'Invalid or expired code.' });

    const user = await pool.query(
      'UPDATE users SET is_verified = TRUE WHERE email = $1 RETURNING id, role, name, email',
      [email]
    );
    await pool.query('DELETE FROM otp_codes WHERE email = $1', [email]);

    res.status(200).json({ token: makeToken(user.rows[0]), user: user.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { password } = req.body;

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password || '', user.password_hash)))
      return res.status(401).json({ error: 'Invalid email or password.' });
    if (!user.is_verified)
      return res.status(403).json({ error: 'Please verify your email first.' });

    res.status(200).json({
      token: makeToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;