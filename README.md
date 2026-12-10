# CertiMagic

A client-side batch certificate generator built with Next.js 15, React 19, Tailwind CSS, PapaParse, jsPDF, and JSZip.

## Features
- **Template Upload**: Upload a certificate background image (PNG/JPG).
- **CSV Data Import**: Parse recipient lists in the browser with PapaParse.
- **Interactive Editor**: Map CSV columns to text fields, adjust fonts, sizes, colors, and alignment.
- **Batch Export**: Generate and download certificates as PNG, JPEG, or PDF (individually or bundled as a ZIP).

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:9002`.

## Deploy to Vercel via GitHub

1. Push this repository to GitHub:
   ```bash
   git add .
   git commit -m "Prepare CertiMagic for Vercel"
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js** — no environment variables or database required).
3. Click **Deploy**.
