const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { auth, adminOnly } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

// Get all products with filters, sorting, search, pagination
router.get('/', async (req, res) => {
  try {
    const { search, category, sort, min_price, max_price, page = 1, limit = 24, rating } = req.query;
    let where = ['1=1'];
    let params = [];

    if (search) {
      where.push('(name LIKE ? OR description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category && category !== 'All') {
      where.push('category = ?');
      params.push(category);
    }
    if (min_price) { where.push('price >= ?'); params.push(parseFloat(min_price)); }
    if (max_price) { where.push('price <= ?'); params.push(parseFloat(max_price)); }
    if (rating) { where.push('rating >= ?'); params.push(parseFloat(rating)); }

    const whereStr = where.join(' AND ');
    
    let orderBy = 'created_at DESC';
    if (sort === 'price_asc') orderBy = 'price ASC';
    else if (sort === 'price_desc') orderBy = 'price DESC';
    else if (sort === 'rating') orderBy = 'rating DESC';
    else if (sort === 'name') orderBy = 'name ASC';

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const [products] = await db.query(
      `SELECT * FROM products WHERE ${whereStr} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(`SELECT COUNT(*) as total FROM products WHERE ${whereStr}`, params);

    res.json({ products, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Get categories
router.get('/categories', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT DISTINCT category, COUNT(*) as count FROM products GROUP BY category ORDER BY category');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Add product
router.post('/', auth, adminOnly, [
  body('name').trim().notEmpty(),
  body('price').isNumeric(),
  body('category').notEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description, price, category, image_url, seller_name, rating, stock, variants } = req.body;
  try {
    const [result] = await db.query(
      'INSERT INTO products (name, description, price, category, image_url, seller_name, rating, stock, variants) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [name, description, price, category, image_url, seller_name, rating || 4.0, stock || 100, JSON.stringify(variants || {})]
    );
    const [newProduct] = await db.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    res.status(201).json(newProduct[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update product
router.put('/:id', auth, adminOnly, async (req, res) => {
  const { name, description, price, category, image_url, seller_name, rating, stock, variants } = req.body;
  try {
    await db.query(
      'UPDATE products SET name=?, description=?, price=?, category=?, image_url=?, seller_name=?, rating=?, stock=?, variants=? WHERE id=?',
      [name, description, price, category, image_url, seller_name, rating, stock, JSON.stringify(variants || {}), req.params.id]
    );
    const [updated] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    res.json(updated[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete product
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
