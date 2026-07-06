const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { auth, adminOnly } = require('../middleware/auth');

router.get('/analytics', auth, adminOnly, async (req, res) => {
  try {
    const [[{ totalUsers }]] = await db.query('SELECT COUNT(*) as totalUsers FROM users WHERE role = "user"');
    const [[{ totalOrders }]] = await db.query('SELECT COUNT(*) as totalOrders FROM orders');
    const [[{ totalRevenue }]] = await db.query('SELECT COALESCE(SUM(total_price),0) as totalRevenue FROM orders WHERE status != "cancelled"');
    const [[{ totalProducts }]] = await db.query('SELECT COUNT(*) as totalProducts FROM products');

    const [ordersByStatus] = await db.query(
      'SELECT status, COUNT(*) as count FROM orders GROUP BY status'
    );

    const [revenueByDay] = await db.query(`
      SELECT DATE(created_at) as date,
             COALESCE(SUM(total_price),0) as revenue,
             COUNT(*) as orders
      FROM orders
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        AND status != 'cancelled'
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    const [topProducts] = await db.query(`
      SELECT p.id, p.name, p.category, p.image_url,
             SUM(oi.quantity) as total_sold,
             SUM(oi.quantity * oi.price) as revenue
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      GROUP BY p.id
      ORDER BY total_sold DESC
      LIMIT 5
    `);

    const [recentOrders] = await db.query(`
      SELECT o.id, o.total_price, o.status, o.created_at,
             u.name as user_name, u.email
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 5
    `);

    res.json({
      stats: {
        totalUsers,
        totalOrders,
        totalRevenue: parseFloat(totalRevenue),
        totalProducts
      },
      ordersByStatus: ordersByStatus.length ? ordersByStatus : [],
      revenueByDay: revenueByDay.length ? revenueByDay : [],
      topProducts: topProducts.length ? topProducts : [],
      recentOrders: recentOrders.length ? recentOrders : []
    });
  } catch (err) {
    console.error('Analytics error:', err.message);
    res.status(500).json({ message: 'Analytics error', error: err.message });
  }
});

router.get('/users', auth, adminOnly, async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    let where = 'role = "user"';
    const params = [];
    if (search) {
      where += ' AND (name LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const [users] = await db.query(
      `SELECT id, name, email, role, created_at FROM users WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM users WHERE ${where}`, params
    );
    for (const user of users) {
      const [[{ orders }]] = await db.query(
        'SELECT COUNT(*) as orders FROM orders WHERE user_id = ?', [user.id]
      );
      const [[{ spent }]] = await db.query(
        'SELECT COALESCE(SUM(total_price),0) as spent FROM orders WHERE user_id = ? AND status != "cancelled"',
        [user.id]
      );
      user.total_orders = orders;
      user.total_spent = parseFloat(spent);
    }
    res.json({ users, total, page: parseInt(page) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/users/:id', auth, adminOnly, async (req, res) => {
  try {
    await db.query('DELETE FROM users WHERE id = ? AND role = "user"', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;