const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { auth } = require('../middleware/auth');

// Get user's cart
router.get('/', auth, async (req, res) => {
  try {
    const [items] = await db.query(
      `SELECT c.id, c.quantity, c.variant, p.id as product_id, p.name, p.price, p.image_url, p.stock, p.seller_name, p.category
       FROM cart c JOIN products p ON c.product_id = p.id WHERE c.user_id = ?`,
      [req.user.id]
    );
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Add to cart
router.post('/', auth, async (req, res) => {
  const { product_id, quantity = 1, variant } = req.body;
  try {
    const [prod] = await db.query('SELECT id, stock FROM products WHERE id = ?', [product_id]);
    if (!prod.length) return res.status(404).json({ message: 'Product not found' });

    const [existing] = await db.query('SELECT id, quantity FROM cart WHERE user_id=? AND product_id=?', [req.user.id, product_id]);
    if (existing.length > 0) {
      const newQty = existing[0].quantity + quantity;
      await db.query('UPDATE cart SET quantity=?, variant=? WHERE id=?', [newQty, JSON.stringify(variant || {}), existing[0].id]);
    } else {
      await db.query('INSERT INTO cart (user_id, product_id, quantity, variant) VALUES (?,?,?,?)',
        [req.user.id, product_id, quantity, JSON.stringify(variant || {})]);
    }
    res.json({ message: 'Added to cart' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update cart item quantity
router.put('/:id', auth, async (req, res) => {
  const { quantity } = req.body;
  try {
    if (quantity <= 0) {
      await db.query('DELETE FROM cart WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    } else {
      await db.query('UPDATE cart SET quantity=? WHERE id=? AND user_id=?', [quantity, req.params.id, req.user.id]);
    }
    res.json({ message: 'Cart updated' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Remove from cart
router.delete('/:id', auth, async (req, res) => {
  try {
    await db.query('DELETE FROM cart WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Removed from cart' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Clear cart
router.delete('/', auth, async (req, res) => {
  try {
    await db.query('DELETE FROM cart WHERE user_id=?', [req.user.id]);
    res.json({ message: 'Cart cleared' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
