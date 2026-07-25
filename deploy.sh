#!/bin/bash
set -e
echo "Building project..."
npm run build
echo "Deploying to Vercel..."
npx vercel --prod
