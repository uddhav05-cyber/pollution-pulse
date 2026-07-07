import React, { useState, useEffect } from "react";
import ReportTab from "./components/ReportTab";
import DashboardTab from "./components/DashboardTab";
import { Report } from "./types";
import { Leaf, LayoutDashboard, Camera, ShieldAlert, Wifi, Database } from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"report" | "dashboard">("dashboard");
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState<{
    mode: string;
    geminiConfigured: boolean;
    online: boolean;
  } | null>(null);

  // Fetch reports and system status on load
  const loadData = async () => {
    setIsLoading(true);
    try {
      // Fetch report entries
      const reportsRes = await fetch("/api/reports");
      if (reportsRes.ok) {
        const reportsData = await reportsRes.json();
        setReports(reportsData);
      }

      // Fetch health/environment status
      const statusRes = await fetch("/api/health");
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setSystemStatus({
          mode: statusData.mode,
          geminiConfigured: statusData.geminiConfigured,
          online: true
        });
      }
    } catch (err) {
      console.error("Connection to backend API failed:", err);
      setSystemStatus((prev) => ({
        mode: prev?.mode || "offline",
        geminiConfigured: prev?.geminiConfigured || false,
        online: false
      }));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleReportCreated = (newReport: Report) => {
    // Add new report to list, maintaining sorted order on the spot
    setReports((prev) => {
      const updated = [newReport, ...prev];
      return updated.sort((a, b) => b.severity - a.severity);
    });
    // Auto-switch to Dashboard so they can instantly see their marker on the map!
    setTimeout(() => {
      setActiveTab("dashboard");
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-natural-bg text-natural-text flex flex-col font-sans">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-natural-border-light shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-natural-primary rounded-xl flex items-center justify-center text-white shadow-md shadow-natural-primary/15 shrink-0">
              <Leaf className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-bold text-natural-text tracking-tight leading-tight">CleanAir & Clear Streets</h1>
              <p className="text-[10px] font-semibold text-natural-muted uppercase tracking-widest">Citizen Pollution Dispatch Portal</p>
            </div>
          </div>

          {/* Tab Controller */}
          <div className="flex items-center bg-[#F1F0EA] p-1 rounded-full border border-natural-border-light">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center space-x-1.5 px-5 py-1.5 rounded-full text-xs font-bold transition duration-150 cursor-pointer ${activeTab === "dashboard" ? "bg-white text-natural-primary shadow-sm" : "text-natural-muted hover:text-natural-text"}`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>City Dashboard</span>
            </button>
            <button
              onClick={() => setActiveTab("report")}
              className={`flex items-center space-x-1.5 px-5 py-1.5 rounded-full text-xs font-bold transition duration-150 cursor-pointer ${activeTab === "report" ? "bg-white text-natural-primary shadow-sm" : "text-natural-muted hover:text-natural-text"}`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Report Hotspot</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* System Status Alert Bar */}
        {systemStatus && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white border border-natural-border-light rounded-2xl text-xs text-natural-muted shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
            <div className="flex items-center space-x-2">
              <Database className="w-4 h-4 text-natural-primary shrink-0" />
              <span className="font-semibold text-natural-text">Storage Strategy:</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${systemStatus.mode === "firebase-cloud" ? "bg-natural-light text-natural-primary border border-natural-border" : "bg-natural-light text-natural-text"}`}>
                {systemStatus.mode === "firebase-cloud" ? "Cloud Mode (Firestore + GCS)" : "Frictionless Local File Storage"}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <span className="flex items-center space-x-1">
                <Wifi className={`w-3.5 h-3.5 ${systemStatus.online ? "text-severity-low" : "text-severity-high"}`} />
                <span className="font-medium">{systemStatus.online ? "Backend Online" : "Backend Offline"}</span>
              </span>
              <span className="text-natural-border">|</span>
              <span className="flex items-center space-x-1">
                <span className={`w-2 h-2 rounded-full ${systemStatus.geminiConfigured ? "bg-severity-low" : "bg-severity-medium"}`}></span>
                <span className="font-medium">{systemStatus.geminiConfigured ? "Gemini 3.5 Active" : "Gemini API Missing"}</span>
              </span>
            </div>
          </div>
        )}

        {/* Content Tabs */}
        {isLoading && reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="w-8 h-8 border-4 border-natural-border border-t-natural-primary rounded-full animate-spin"></div>
            <p className="text-xs text-natural-muted font-medium mt-3">Fetching local municipal records...</p>
          </div>
        ) : activeTab === "dashboard" ? (
          <DashboardTab
            reports={reports}
            onRefresh={loadData}
            isLoading={isLoading}
          />
        ) : (
          <ReportTab onReportCreated={handleReportCreated} />
        )}
      </main>

      {/* Simple Footer */}
      <footer className="bg-[#F1F0EA] border-t border-natural-border py-6 text-center text-xs text-natural-muted">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-medium">© 2026 CleanAir & Clear Streets MVP. Developed for municipal hotspot dispatch.</p>
          <div className="flex items-center space-x-4 font-semibold uppercase tracking-widest text-[10px] text-natural-muted">
            <span>TypeScript Stack</span>
            <span>•</span>
            <span>Vite React</span>
            <span>•</span>
            <span>Express API</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
