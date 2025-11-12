#!/bin/bash

# Andrews Forest Image Search - Local Testing Script

echo "🌲 Andrews Forest Image Search - Backend Test"
echo "=============================================="
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "❌ Error: .env file not found"
    echo "Creating .env from template..."
    cat > .env << EOF
DB_SERVER=COFDB2022.forestry.oregonstate.edu
DB_USER=WriteLTERWeb
DB_PASSWORD=hBpucstG1FaOflkai8Db
DB_NAME=LTERMETA
PORT=3001
ALLOWED_ORIGINS=*
EOF
    echo "✅ .env file created"
fi

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    echo ""
fi

# Start the server
echo "🚀 Starting backend server..."
echo ""
echo "Server will start on: http://localhost:3001"
echo ""
echo "Test endpoints:"
echo "  Health: http://localhost:3001/api/health"
echo "  Sample: http://localhost:3001/api/test"
echo ""
echo "Press Ctrl+C to stop"
echo ""

npm start
