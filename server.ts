import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import admin from "firebase-admin";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Middleware for JSON parsing and CORS (for local development flexibility)
app.use(express.json());
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Configure local upload directory
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Serve uploaded files statically so they can be viewed in the client
app.use("/uploads", express.static(UPLOADS_DIR));

// Configure multer for memory storage so we can process files as buffers
const upload = multer({ storage: multer.memoryStorage() });

// -------------------------------------------------------------
// Initialize Gemini API
// -------------------------------------------------------------
const geminiApiKey = process.env.GEMINI_API_KEY;
if (!geminiApiKey) {
  console.warn("⚠️ WARNING: GEMINI_API_KEY environment variable is not set. Gemini calls will fail.");
}

const ai = new GoogleGenAI({
  apiKey: geminiApiKey || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// -------------------------------------------------------------
// Initialize Firebase Admin (Conditional Setup for Dual-Mode)
// -------------------------------------------------------------
let useFirebase = false;
let db: any = null;
let bucket: any = null;

// Try to find a Firebase service account JSON file
const serviceAccountPath = path.join(process.cwd(), "firebase-service-account.json");
const hasServiceAccountEnv = !!process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

if (hasServiceAccountEnv || fs.existsSync(serviceAccountPath)) {
  try {
    let serviceAccount: any;
    if (hasServiceAccountEnv) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON!);
    } else {
      serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
    }

    const storageBucketName = process.env.FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.appspot.com`;

    const firebaseAdmin = admin as any;
    firebaseAdmin.initializeApp({
      credential: firebaseAdmin.credential.cert(serviceAccount),
      storageBucket: storageBucketName,
    });

    db = firebaseAdmin.firestore();
    bucket = firebaseAdmin.storage().bucket();
    useFirebase = true;
    console.log("🔥 Firebase Admin SDK initialized successfully in Cloud Mode.");
  } catch (err: any) {
    console.error("❌ Failed to initialize Firebase Admin SDK. Falling back to Local Mode:", err.message);
  }
} else {
  console.log("💾 No Firebase service account found. Operating in Local Mode with reports-db.json and local uploads.");
}

// Local Database Helpers
const LOCAL_DB_PATH = path.join(process.cwd(), "reports-db.json");

function getLocalReports(): any[] {
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveLocalReports(reports: any[]) {
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(reports, null, 2), "utf8");
}

// -------------------------------------------------------------
// API Endpoints
// -------------------------------------------------------------

// GET /api/reports - Fetch all reports sorted by severity descending
app.get("/api/reports", async (req, res) => {
  try {
    if (useFirebase && db) {
      const snapshot = await db.collection("reports").orderBy("severity", "desc").get();
      const reports: any[] = [];
      snapshot.forEach((doc) => {
        reports.push({ id: doc.id, ...doc.data() });
      });
      return res.json(reports);
    } else {
      const reports = getLocalReports();
      // Sort reports by severity (descending)
      reports.sort((a, b) => b.severity - a.severity);
      return res.json(reports);
    }
  } catch (err: any) {
    console.error("Error fetching reports:", err);
    return res.status(500).json({ error: "Failed to fetch reports: " + err.message });
  }
});

// POST /api/report - Create report, analyze with Gemini, upload and save
app.post("/api/report", upload.single("photo"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "A photo file is required for the report." });
    }

    const lat = req.body.lat ? parseFloat(req.body.lat) : 37.7749; // default San Francisco
    const lng = req.body.lng ? parseFloat(req.body.lng) : -122.4194;
    const timestamp = new Date().toISOString();

    console.log(`Processing report upload. Lat: ${lat}, Lng: ${lng}`);

    // Convert file buffer to base64 for Gemini
    const base64Photo = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype;

    console.log("Analyzing photo with Gemini 3.5 Flash...");
    
    // Call Gemini 3.5 Flash for Multimodal Vision Analysis
    const geminiResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Photo,
          },
        },
        {
          text: "Analyze this image of a local environment issue. Classify it and return a strict JSON response. Identify the category, assess its severity, write a plain language description for a municipal officer, and recommend a practical, short action.",
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: {
              type: Type.STRING,
              description: "The primary type of issue. Must be exactly one of: 'garbage', 'open_drain', 'air_smoke', 'water_pollution', 'debris', or 'other'.",
            },
            severity: {
              type: Type.INTEGER,
              description: "A scale of 1 to 5, where 1 is minor/cosmetic and 5 is an urgent public health/environmental risk.",
            },
            description: {
              type: Type.STRING,
              description: "One clear, plain-language sentence describing the exact issue visible, suitable for a municipal worker.",
            },
            recommended_action: {
              type: Type.STRING,
              description: "One short action-oriented sentence advising how city workers can resolve this specific issue.",
            },
          },
          required: ["category", "severity", "description", "recommended_action"],
        },
      },
    });

    const aiText = geminiResponse.text;
    if (!aiText) {
      throw new Error("Empty response from Gemini analysis.");
    }

    console.log("Gemini response text:", aiText);
    const aiResult = JSON.parse(aiText.trim());

    // Strict validation of the parsed category and severity to fit expected constraints
    const allowedCategories = ["garbage", "open_drain", "air_smoke", "water_pollution", "debris", "other"];
    const category = allowedCategories.includes(aiResult.category) ? aiResult.category : "other";
    const severity = Math.max(1, Math.min(5, Number(aiResult.severity) || 3));

    let photo_url = "";
    const reportId = "report_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now();

    if (useFirebase && bucket && db) {
      // --- Firebase Mode ---
      console.log("Uploading photo to Firebase Storage...");
      const fileExtension = path.extname(req.file.originalname) || ".jpg";
      const gcsFileName = `reports/${reportId}${fileExtension}`;
      const gcsFile = bucket.file(gcsFileName);

      await gcsFile.save(req.file.buffer, {
        metadata: { contentType: mimeType },
        public: true,
      });

      // Public URL on GCS
      photo_url = `https://storage.googleapis.com/${bucket.name}/${gcsFileName}`;
      console.log(`Uploaded to Firebase Storage: ${photo_url}`);

      const reportData = {
        category,
        severity,
        description: aiResult.description || "Unspecified pollution hotspot",
        recommended_action: aiResult.recommended_action || "Investigate the site",
        photo_url,
        lat,
        lng,
        timestamp,
      };

      console.log("Saving report to Firestore...");
      await db.collection("reports").doc(reportId).set(reportData);

      return res.status(201).json({
        id: reportId,
        ...reportData,
      });
    } else {
      // --- Local Mode ---
      console.log("Saving photo locally to uploads folder...");
      const fileExtension = path.extname(req.file.originalname) || ".jpg";
      const localFileName = `${reportId}${fileExtension}`;
      const localFilePath = path.join(UPLOADS_DIR, localFileName);

      fs.writeFileSync(localFilePath, req.file.buffer);

      // We'll build the image URL relative to our host
      const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
      photo_url = `${appUrl}/uploads/${localFileName}`;
      console.log(`Saved locally: ${photo_url}`);

      const reportData = {
        id: reportId,
        category,
        severity,
        description: aiResult.description || "Unspecified pollution hotspot",
        recommended_action: aiResult.recommended_action || "Investigate the site",
        photo_url,
        lat,
        lng,
        timestamp,
      };

      const localReports = getLocalReports();
      localReports.push(reportData);
      saveLocalReports(localReports);

      return res.status(201).json(reportData);
    }
  } catch (err: any) {
    console.error("Error creating report:", err);
    return res.status(500).json({ error: "Failed to analyze and save report: " + err.message });
  }
});

// Health check route
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    mode: useFirebase ? "firebase-cloud" : "local-filesystem",
    geminiConfigured: !!process.env.GEMINI_API_KEY,
  });
});

// -------------------------------------------------------------
// Serve Frontend / Vite Middleware Setup
// -------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in development mode with Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in production mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 CleanAir & Clear Streets server running on http://localhost:${PORT}`);
  });
}

startServer();
