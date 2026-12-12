const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const router = express.Router();

const POST_SQL = `
  SELECT p.id, p.title, p.description, p.event_name, p.status, p.created_at,
         p.creator_id, u.name AS creator_name,
         COALESCE(json_agg(json_build_object(
           'id', tp.id, 'role_title', tp.role_title,
           'skill', s.name, 'filled_by', tp.filled_by
         ) ORDER BY tp.id) FILTER (WHERE tp.id IS NOT NULL), '[]') AS positions
  FROM team_posts p
  JOIN users u ON u.id = p.creator_id
  LEFT JOIN team_positions tp ON tp.post_id = p.id
  LEFT JOIN skills s ON s.id = tp.skill_id
`;

// GET /api/posts?status=open&skill=Python
router.get('/', requireAuth, async (req, res) => {
  try {
    const { status, skill } = req.query;
    const where = ['TRUE'];
    const params = [];
    if (status) { params.push(status); where.push(`p.status = $${params.length}`); }
    if (skill) {
      params.push(skill);
      where.push(`p.id IN (
        SELECT tp2.post_id FROM team_positions tp2
        JOIN skills s2 ON s2.id = tp2.skill_id
        WHERE LOWER(s2.name) = LOWER($${params.length}) AND tp2.filled_by IS NULL)`);
    }
    const result = await pool.query(
      `${POST_SQL} WHERE ${where.join(' AND ')} GROUP BY p.id, u.name ORDER BY p.created_at DESC`,
      params
    );
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// GET /api/posts/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid id.' });
    const result = await pool.query(`${POST_SQL} WHERE p.id = $1 GROUP BY p.id, u.name`, [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Post not found.' });
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// POST /api/posts
// body: { title, description, event_name, positions: [{ role_title, skill_id }] }
router.post('/', requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { title, description, event_name, positions } = req.body;
    if (!title || !title.trim())
      return res.status(400).json({ error: 'Title is required.' });
    if (!Array.isArray(positions) || positions.length === 0)
      return res.status(400).json({ error: 'Add at least one position.' });
    for (const p of positions) {
      if (!p.role_title || !String(p.role_title).trim())
        return res.status(400).json({ error: 'Every position needs a role title.' });
    }

    await client.query('BEGIN');
    const post = await client.query(
      `INSERT INTO team_posts (creator_id, title, description, event_name)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [req.user.id, title.trim(), description || null, event_name || null]
    );
    for (const p of positions) {
      await client.query(
        'INSERT INTO team_positions (post_id, role_title, skill_id) VALUES ($1, $2, $3)',
        [post.rows[0].id, String(p.role_title).trim(), p.skill_id || null]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ id: post.rows[0].id, message: 'Post created.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  } finally {
    client.release();
  }
});

// PUT /api/posts/:id  (creator only)
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid id.' });
    const { title, description, event_name, status } = req.body;
    if (!title || !title.trim())
      return res.status(400).json({ error: 'Title is required.' });
    if (status && !['open', 'closed'].includes(status))
      return res.status(400).json({ error: 'Status must be open or closed.' });

    const existing = await pool.query('SELECT creator_id FROM team_posts WHERE id = $1', [id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Post not found.' });
    if (existing.rows[0].creator_id !== req.user.id)
      return res.status(403).json({ error: 'Only the creator can edit this post.' });

    await pool.query(
      `UPDATE team_posts SET title=$1, description=$2, event_name=$3, status=COALESCE($4, status)
       WHERE id=$5`,
      [title.trim(), description || null, event_name || null, status || null, id]
    );
    res.status(200).json({ message: 'Post updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// DELETE /api/posts/:id  (creator or admin)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid id.' });
    const existing = await pool.query('SELECT creator_id FROM team_posts WHERE id = $1', [id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Post not found.' });
    if (existing.rows[0].creator_id !== req.user.id && req.user.role !== 'admin')
      return res.status(403).json({ error: 'Not allowed.' });

    await pool.query('DELETE FROM team_posts WHERE id = $1', [id]);
    res.status(200).json({ message: 'Post deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;