const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const router = express.Router();

// POST /api/applications  body: { position_id, message }
router.post('/', requireAuth, async (req, res) => {
  try {
    const positionId = parseInt(req.body.position_id, 10);
    if (Number.isNaN(positionId))
      return res.status(400).json({ error: 'position_id is required.' });

    const pos = await pool.query(
      `SELECT tp.filled_by, p.status, p.creator_id
       FROM team_positions tp JOIN team_posts p ON p.id = tp.post_id
       WHERE tp.id = $1`, [positionId]);
    if (!pos.rows.length) return res.status(404).json({ error: 'Position not found.' });

    const { filled_by, status, creator_id } = pos.rows[0];
    if (creator_id === req.user.id)
      return res.status(403).json({ error: 'You cannot apply to your own post.' });
    if (status !== 'open' || filled_by)
      return res.status(400).json({ error: 'This position is no longer open.' });

    try {
      await pool.query(
        'INSERT INTO applications (position_id, applicant_id, message) VALUES ($1, $2, $3)',
        [positionId, req.user.id, req.body.message || null]
      );
    } catch (e) {
      if (e.code === '23505')
        return res.status(409).json({ error: 'You already applied for this position.' });
      throw e;
    }
    res.status(201).json({ message: 'Application sent.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// GET /api/applications/mine  - applications I sent
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.id, a.status, a.message, a.created_at,
              tp.role_title, p.id AS post_id, p.title AS post_title
       FROM applications a
       JOIN team_positions tp ON tp.id = a.position_id
       JOIN team_posts p ON p.id = tp.post_id
       WHERE a.applicant_id = $1 ORDER BY a.created_at DESC`, [req.user.id]);
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// GET /api/applications/received  - applications to my posts
router.get('/received', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.id, a.status, a.message, a.created_at,
              tp.id AS position_id, tp.role_title, p.id AS post_id, p.title AS post_title,
              u.id AS applicant_id, u.name AS applicant_name, u.department AS applicant_department
       FROM applications a
       JOIN team_positions tp ON tp.id = a.position_id
       JOIN team_posts p ON p.id = tp.post_id
       JOIN users u ON u.id = a.applicant_id
       WHERE p.creator_id = $1 ORDER BY a.created_at DESC`, [req.user.id]);
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// PUT /api/applications/:id  body: { status: 'accepted' | 'rejected' }  (post creator only)
router.put('/:id', requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body;
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid id.' });
    if (!['accepted', 'rejected'].includes(status))
      return res.status(400).json({ error: 'Status must be accepted or rejected.' });

    await client.query('BEGIN');
    const found = await client.query(
      `SELECT a.status, a.position_id, a.applicant_id,
              tp.filled_by, tp.post_id, p.creator_id
       FROM applications a
       JOIN team_positions tp ON tp.id = a.position_id
       JOIN team_posts p ON p.id = tp.post_id
       WHERE a.id = $1
       FOR UPDATE OF a, tp`, [id]);

    if (!found.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Application not found.' });
    }
    const row = found.rows[0];
    if (row.creator_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only the post creator can decide.' });
    }
    if (row.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This application was already decided.' });
    }

    if (status === 'rejected') {
      await client.query("UPDATE applications SET status = 'rejected' WHERE id = $1", [id]);
    } else {
      if (row.filled_by) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'This position is already filled.' });
      }
      await client.query('UPDATE team_positions SET filled_by = $1 WHERE id = $2',
        [row.applicant_id, row.position_id]);
      await client.query("UPDATE applications SET status = 'accepted' WHERE id = $1", [id]);
      await client.query(
        "UPDATE applications SET status = 'rejected' WHERE position_id = $1 AND id <> $2 AND status = 'pending'",
        [row.position_id, id]);
      const open = await client.query(
        'SELECT COUNT(*)::int AS n FROM team_positions WHERE post_id = $1 AND filled_by IS NULL',
        [row.post_id]);
      if (open.rows[0].n === 0)
        await client.query("UPDATE team_posts SET status = 'closed' WHERE id = $1", [row.post_id]);
    }
    await client.query('COMMIT');
    res.status(200).json({ message: `Application ${status}.` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  } finally {
    client.release();
  }
});

// DELETE /api/applications/:id  - withdraw my pending application
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid id.' });
    const found = await pool.query(
      'SELECT applicant_id, status FROM applications WHERE id = $1', [id]);
    if (!found.rows.length) return res.status(404).json({ error: 'Application not found.' });
    if (found.rows[0].applicant_id !== req.user.id)
      return res.status(403).json({ error: 'Not allowed.' });
    if (found.rows[0].status !== 'pending')
      return res.status(400).json({ error: 'Only pending applications can be withdrawn.' });
    await pool.query('DELETE FROM applications WHERE id = $1', [id]);
    res.status(200).json({ message: 'Application withdrawn.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;