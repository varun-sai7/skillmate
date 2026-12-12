const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const router = express.Router();

// GET /api/skills  - list all available skills
router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name FROM skills ORDER BY name');
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;