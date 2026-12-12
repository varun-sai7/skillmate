const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const router = express.Router();

const PROFILE_SQL = `
  SELECT u.id, u.name, u.email, u.department, u.year, u.bio, u.github_url, u.linkedin_url,
         COALESCE(json_agg(json_build_object('id', s.id, 'name', s.name))
                  FILTER (WHERE s.id IS NOT NULL), '[]') AS skills
  FROM users u
  LEFT JOIN user_skills us ON us.user_id = u.id
  LEFT JOIN skills s ON s.id = us.skill_id
`;

// GET /api/profiles?skill=Python&department=CYS&year=2
// Search students, with optional filters
router.get('/', requireAuth, async (req, res) => {
  try {
    const { skill, department, year } = req.query;
    const where = ['u.is_verified = TRUE'];
    const params = [];

    if (department) { params.push(department.toUpperCase()); where.push(`u.department = $${params.length}`); }
    if (year) { params.push(parseInt(year, 10)); where.push(`u.year = $${params.length}`); }
    if (skill) {
      params.push(skill);
      where.push(`u.id IN (
        SELECT us2.user_id FROM user_skills us2
        JOIN skills s2 ON s2.id = us2.skill_id
        WHERE LOWER(s2.name) = LOWER($${params.length}))`);
    }

    const result = await pool.query(
      `${PROFILE_SQL} WHERE ${where.join(' AND ')} GROUP BY u.id ORDER BY u.name`,
      params
    );
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// GET /api/profiles/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`${PROFILE_SQL} WHERE u.id = $1 GROUP BY u.id`, [req.user.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Profile not found.' });
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// GET /api/profiles/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid id.' });
    const result = await pool.query(
      `${PROFILE_SQL} WHERE u.id = $1 AND u.is_verified = TRUE GROUP BY u.id`, [id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Student not found.' });
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// PUT /api/profiles/me  - update my profile and skills
router.put('/me', requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, department, year, bio, github_url, linkedin_url, skillIds } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ error: 'Name is required.' });
    if (year !== undefined && year !== null && (!Number.isInteger(year) || year < 1 || year > 5))
      return res.status(400).json({ error: 'Year must be a number from 1 to 5.' });
    if (skillIds !== undefined && !Array.isArray(skillIds))
      return res.status(400).json({ error: 'skillIds must be a list.' });

    await client.query('BEGIN');
    await client.query(
      `UPDATE users SET name=$1, department=$2, year=$3, bio=$4, github_url=$5, linkedin_url=$6
       WHERE id=$7`,
      [name.trim(), department || null, year ?? null, bio || null,
       github_url || null, linkedin_url || null, req.user.id]
    );
    if (Array.isArray(skillIds)) {
      await client.query('DELETE FROM user_skills WHERE user_id = $1', [req.user.id]);
      for (const sid of skillIds) {
        await client.query(
          'INSERT INTO user_skills (user_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [req.user.id, sid]
        );
      }
    }
    await client.query('COMMIT');
    res.status(200).json({ message: 'Profile updated.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  } finally {
    client.release();
  }
});

module.exports = router;