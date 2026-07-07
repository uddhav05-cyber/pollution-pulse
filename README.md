# 🍃 CleanAir & Clear Streets

**CleanAir & Clear Streets** is a full-stack citizen-reporting MVP designed for a fast-paced 5-hour hackathon. It empowers local citizens to instantly snap/upload photos of environmental and civic concerns (such as garbage piles, open smoke, water pollution, open drains, or blockages) from their phones. The platform auto-captures their physical GPS location and leverages **Gemini 3.5 Flash**'s advanced multimodal vision to instantly categorize, grade, describe, and prescribe concrete municipal response strategies.

---

## 🚀 Key Features & Flow

1. **Citizen Reporting (`/src/components/ReportTab.tsx`)**:
   - A fully mobile-optimized layout with large touch targets.
   - Live browser-based geolocation capture (`navigator.geolocation`).
   - Drag-and-drop or camera uploads with `capture="environment"`.
   - Dynamic visual loading logs mapping the AI reasoning process in real-time.

2. **Municipal Dashboard (`/src/components/DashboardTab.tsx`)**:
   - An interactive map powered by **react-leaflet** and **OpenStreetMap** (100% free, requiring zero external API keys).
   - Custom Tailwind CSS map pins color-coded by severity (Green = Low, Yellow = Medium, Red = Urgent).
   - Interactive search, category filters, and severity filters.
   - Comprehensive analytical KPI metrics displaying total hotspots, average risk, and urgent reports.
   - A complete sortable list with detailed descriptions and full-screen modal zoom previews.

---

## 🛠️ Technology Stack & Dependencies

- **Frontend**: React (v19) + Tailwind CSS (v4) + Lucide Icons + Motion
- **Map Visuals**: React-Leaflet + Leaflet CSS (served locally)
- **Backend**: Express (Node.js) + TypeScript (`tsx`) + `multer` (for handling file upload buffers)
- **AI Analysis**: Gemini 3.5 Flash via the modern official `@google/genai` TypeScript SDK
- **Data Persistence**: **Frictionless Dual-Mode** (Firestore + Firebase Storage Cloud Mode OR an automatic local JSON/filesystem fallback)

---

## 💾 Frictionless Dual-Mode Storage (Frictionless MVP)

To maximize reliability and ensure a zero-friction evaluation, this app implements a dual-mode persistence layer:
1. **Local Mode (Default)**: Saves report entries in `./reports-db.json` and writes uploaded photos into the `./uploads/` directory (exposed statically via Express). This runs **instantly** out-of-the-box with zero database configurations required!
2. **Cloud Mode**: If a `firebase-service-account.json` or `FIREBASE_SERVICE_ACCOUNT_JSON` environment variable is detected, the backend automatically transitions to live Firebase Firestore collections and public Firebase Storage Buckets.

---

## ⚙️ Quick-Start Setup Guide

### 1. Configure Secrets & Environment Variables

Create a `.env` file (or set these inside your AI Studio Secrets panel):

```env
# Gemini API Access
GEMINI_API_KEY="your-gemini-api-key"

# App Location (Used for referencing local photo asset URLs)
APP_URL="http://localhost:3000"

# Optional: Live Firebase Cloud Integration
# FIREBASE_SERVICE_ACCOUNT_JSON='{"type": "service_account", "project_id": ...}'
# FIREBASE_STORAGE_BUCKET="your-gcs-bucket-name.appspot.com"
```

### 2. Install Project Dependencies

Run the following command at the root of the workspace:
```bash
npm install
```

### 3. Start the Application Server (Vite + Express)

Boot the unified full-stack dev server (Vite handles the client assets, Express hosts the API routes on Port 3000):
```bash
npm run dev
```

Open your browser to `http://localhost:3000` to interact with the MVP.

---

## 📋 Production Build

To compile the single-page React app and bundle the TypeScript backend server for production, run:
```bash
npm run build
```
The application compiles all assets into `/dist` and bundles the Express server to CJS `/dist/server.cjs` via `esbuild` for ultra-fast startup and deployment compatibility.
To launch the production server:
```bash
npm run start
```
