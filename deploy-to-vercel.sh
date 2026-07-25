#!/bin/bash

# Simple deployment script for Vercel
# This script will deploy the project to Vercel

set -e

echo "Building the project..."
npm run build

echo ""
echo "Deploying to Vercel..."
echo ""

# Try to deploy using Vercel CLI
if command -v vercel &> /dev/null; then
    vercel --prod --yes
elif [ -f "node_modules/.bin/vercel" ]; then
    npx vercel --prod --yes
else
    echo "Vercel CLI not found. Installing..."
    npm install --save-dev vercel
    npx vercel --prod --yes
fi

echo ""
echo "Deployment complete!"
