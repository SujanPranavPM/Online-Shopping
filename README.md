# 🛍️ ShopIndia — Full-Stack E-Commerce Application

A complete e-commerce platform with MySQL, Node.js/Express backend and vanilla JS frontend.

---

## 🚀 Quick Start (5 steps)

### Prerequisites
- Node.js v16+
- MySQL 8.0+

---

### Step 1 — Create MySQL Database

```sql
CREATE DATABASE ecommerce_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

### Step 2 — Configure Environment

Edit `backend/.env`:

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=ecommerce_db
JWT_SECRET=shopindia_secret_key_change_in_production
ADMIN_EMAIL=admin@shop.com
ADMIN_PASSWORD=Admin@123
```

---

### Step 3 — Install Dependencies

```bash
cd backend
npm install
```

---

### Step 4 — Initialize DB Tables + Seed Products

```bash
# Create all tables
node initDB.js

# Seed 500+ products and admin user
node seed.js
```

---

### Step 5 — Start the Server

```bash
npm start
# or for development with auto-reload:
npm run dev
```

Open **http://localhost:5000** in your browser 🎉

---

## 🔐 Default Credentials

| Role  | Email             | Password  |
|-------|-------------------|-----------|
| Admin | admin@shop.com    | Admin@123 |
| User  | Register yourself |           |

---

## 📁 Project Structure

```
ecommerce/
├── backend/
│   ├── config/
│   │   └── db.js              # MySQL connection pool
│   ├── middleware/
│   │   └── auth.js            # JWT auth + admin guard
│   ├── routes/
│   │   ├── auth.js            # POST /api/auth/login|register
│   │   ├── products.js        # GET/POST/PUT/DELETE /api/products
│   │   ├── cart.js            # Cart CRUD /api/cart
│   │   ├── orders.js          # Orders /api/orders
│   │   └── admin.js           # Admin analytics + user mgmt
│   ├── initDB.js              # Creates all MySQL tables
│   ├── seed.js                # Seeds 500+ products
│   ├── server.js              # Express app entry point
│   ├── .env                   # Environment config
│   └── package.json
└── frontend/
    ├── index.html             # Single-page app
    ├── css/
    │   └── style.css          # Full styles + dark/light mode
    └── js/
        └── app.js             # All frontend logic
```

---

## 🗄️ Database Schema

| Table        | Description                          |
|--------------|--------------------------------------|
| users        | Registered users with roles          |
| products     | 500+ products with variants & images |
| cart         | Per-user persistent cart             |
| orders       | Order records with status tracking   |
| order_items  | Line items per order                 |

---

## ✨ Features

### User Side
- 🔐 Register / Login (JWT)
- 🛍️ Browse 500+ products
- 🔍 Search, filter by category, price, rating
- ↕️ Sort by price / rating / name
- 📦 Product detail with variants & quantity
- 🛒 Persistent cart (saved to DB)
- 💳 Checkout with address form
- 📋 Order history with status

### Admin Dashboard (`/` → Admin login)
- 📊 Analytics: revenue, orders, users, top products
- 📈 Bar charts (7-day revenue) + donut chart (order status)
- 🛍️ Product management: add / edit / delete
- 📦 Order management: view all + update status
- 👥 User management: view all + delete

### UI/UX
- 🌙 Dark mode / Light mode toggle
- 📱 Fully responsive (mobile, tablet, desktop)
- ⚡ Skeleton loading states
- 🍞 Toast notifications
- 🔄 Pagination

---

## 🔌 API Endpoints

```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me

GET    /api/products              ?search=&category=&sort=&page=&limit=
GET    /api/products/categories
GET    /api/products/:id
POST   /api/products              [admin]
PUT    /api/products/:id          [admin]
DELETE /api/products/:id          [admin]

GET    /api/cart                  [auth]
POST   /api/cart                  [auth]
PUT    /api/cart/:id              [auth]
DELETE /api/cart/:id              [auth]

POST   /api/orders                [auth]
GET    /api/orders/my             [auth]
GET    /api/orders                [admin]
PATCH  /api/orders/:id/status     [admin]

GET    /api/admin/analytics       [admin]
GET    /api/admin/users           [admin]
DELETE /api/admin/users/:id       [admin]
```
