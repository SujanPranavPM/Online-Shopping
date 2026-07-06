#!/bin/bash
# ─────────────────────────────────────────────
# ShopIndia — Automated Setup Script
# ─────────────────────────────────────────────
set -e
echo ""
echo "╔══════════════════════════════════════╗"
echo "║     ShopIndia — Setup Script         ║"
echo "╚══════════════════════════════════════╝"
echo ""

# Check Node
if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found. Install from https://nodejs.org"; exit 1
fi
echo "✅ Node.js $(node -v)"

# Check MySQL
if ! command -v mysql &> /dev/null; then
  echo "⚠️  MySQL CLI not found. Make sure MySQL server is running."
fi

# Install backend deps
echo ""
echo "📦 Installing backend dependencies..."
cd backend
npm install

# Prompt for DB password
echo ""
read -p "🔑 Enter your MySQL root password (press Enter if none): " DBPASS

# Update .env
if [ -n "$DBPASS" ]; then
  sed -i "s/DB_PASSWORD=.*/DB_PASSWORD=$DBPASS/" .env
  echo "✅ .env updated with password"
fi

# Create DB
echo ""
echo "🗄️  Creating MySQL database..."
if [ -n "$DBPASS" ]; then
  mysql -u root -p"$DBPASS" -e "CREATE DATABASE IF NOT EXISTS ecommerce_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>/dev/null || echo "⚠️  Could not auto-create DB. Please run: CREATE DATABASE ecommerce_db;"
else
  mysql -u root -e "CREATE DATABASE IF NOT EXISTS ecommerce_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>/dev/null || echo "⚠️  Could not auto-create DB. Please run: CREATE DATABASE ecommerce_db;"
fi

# Init tables
echo ""
echo "📋 Creating database tables..."
node initDB.js

# Seed products
echo ""
echo "🌱 Seeding 500+ products..."
node seed.js

# Done
echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║  ✅ Setup complete!                                  ║"
echo "║                                                      ║"
echo "║  Start the server:  npm start                        ║"
echo "║  Open in browser:   http://localhost:5000            ║"
echo "║                                                      ║"
echo "║  Admin login:  admin@shop.com  /  Admin@123          ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
