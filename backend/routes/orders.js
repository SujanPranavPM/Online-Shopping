const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { auth, adminOnly } = require('../middleware/auth');

// Place order from cart
router.post('/', auth, async (req, res) => {
  const { shipping_address } = req.body;
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [cartItems] = await conn.query(
      `SELECT c.id as cart_id, c.product_id, c.quantity, c.variant,
              p.price, p.stock, p.name
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?`,
      [req.user.id]
    );

    if (!cartItems.length) {
      await conn.rollback(); conn.release();
      return res.status(400).json({ message: 'Cart is empty' });
    }

    for (const item of cartItems) {
      if (item.stock < item.quantity) {
        await conn.rollback(); conn.release();
        return res.status(400).json({ message: `Insufficient stock for "${item.name}"` });
      }
    }

    const total = cartItems.reduce((sum, item) => sum + parseFloat(item.price) * item.quantity, 0);

    const [orderResult] = await conn.query(
      'INSERT INTO orders (user_id, total_price, shipping_address, status) VALUES (?,?,?,?)',
      [req.user.id, total.toFixed(2), shipping_address || 'Default Address', 'placed']
    );
    const orderId = orderResult.insertId;

    for (const item of cartItems) {
      const variantData = item.variant
        ? (typeof item.variant === 'string' ? item.variant : JSON.stringify(item.variant))
        : null;
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price, variant) VALUES (?,?,?,?,?)',
        [orderId, item.product_id, item.quantity, item.price, variantData]
      );
      await conn.query(
        'UPDATE products SET stock = GREATEST(stock - ?, 0) WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }

    await conn.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    await conn.commit();
    conn.release();

    res.status(201).json({ message: 'Order placed successfully', orderId });
  } catch (err) {
    if (conn) { try { await conn.rollback(); conn.release(); } catch {} }
    console.error('Order error:', err.message);
    res.status(500).json({ message: 'Failed to place order', error: err.message });
  }
});

// Get logged-in user's orders
router.get('/my', auth, async (req, res) => {
  try {
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    for (const order of orders) {
      const [items] = await db.query(
        `SELECT oi.*, COALESCE(p.name,'Deleted Product') as name,
                COALESCE(p.image_url,'') as image_url
         FROM order_items oi
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`,
        [order.id]
      );
      order.items = items;
    }
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Get all orders
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    let where = '1=1';
    const params = [];
    if (status) { where += ' AND o.status = ?'; params.push(status); }
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const [orders] = await db.query(
      `SELECT o.*, u.name as user_name, u.email
       FROM orders o JOIN users u ON o.user_id = u.id
       WHERE ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM orders o WHERE ${where}`, params
    );
    for (const order of orders) {
      const [items] = await db.query(
        `SELECT oi.*, COALESCE(p.name,'Deleted Product') as name
         FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`,
        [order.id]
      );
      order.items = items;
    }
    res.json({ orders, total, page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single order
router.get('/:id', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Order not found' });
    const order = rows[0];
    const [items] = await db.query(
      `SELECT oi.*, COALESCE(p.name,'Deleted Product') as name,
              COALESCE(p.image_url,'') as image_url
       FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = ?`,
      [order.id]
    );
    order.items = items;
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update order status
router.patch('/:id/status', auth, adminOnly, async (req, res) => {
  const { status } = req.body;
  const valid = ['placed', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ message: 'Invalid status' });
  try {
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Order status updated' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;