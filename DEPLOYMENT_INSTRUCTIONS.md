# Deployment Instructions for PDF QR Code Generator

## Option 1: Deploy to Vercel (Recommended)

### Automatic Deployment via GitHub Integration

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click "New Project"
3. Import the GitHub repository: `Fahadkhnn/crypto-wallet-dashboard`
4. Select the branch: `cursor/pdf-qr-generator-7108`
5. Configure project settings:
   - **Framework Preset**: Vite
   - **Root Directory**: ./
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
6. Click "Deploy"

### Manual Deployment via Vercel CLI

```bash
# Install Vercel CLI (if not already installed)
npm install -g vercel

# Login to Vercel
vercel login

# Deploy to production
vercel --prod
```

## Option 2: Deploy to Netlify

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Login to Netlify
netlify login

# Deploy
netlify deploy --prod --dir=dist
```

## Option 3: Deploy to GitHub Pages

1. Go to repository Settings > Pages
2. Select branch: `cursor/pdf-qr-generator-7108`
3. Set folder to `/dist` (after configuring GitHub Actions)

## Option 4: Deploy to Surge.sh

```bash
# Install Surge
npm install -g surge

# Deploy
cd dist && surge --domain pdf-qr-generator.surge.sh
```

## Testing the Deployment

After deployment, test the following:

1. ✅ Upload a multi-page PDF file
2. ✅ Enter a valid HTTPS URL
3. ✅ Generate the PDF with QR code
4. ✅ Download the modified PDF
5. ✅ Open the PDF and verify QR codes appear on ALL pages
6. ✅ Scan QR code with mobile phone camera
7. ✅ Verify QR code is sharp and scannable

## Build Configuration

The project includes:
- `vercel.json` - Vercel configuration
- Production build command: `npm run build`
- Output directory: `dist/`
