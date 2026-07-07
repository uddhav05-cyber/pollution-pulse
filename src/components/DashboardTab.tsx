import React, { useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { Report, ReportCategory } from "../types";
import { AlertTriangle, MapPin, Eye, Search, Filter, Shield, Clock, TrendingUp } from "lucide-react";

interface DashboardTabProps {
  reports: Report[];
  onRefresh: () => void;
  isLoading: boolean;
}

// Map color configuration based on severity
const SEVERITY_COLORS = {
  low: { text: "text-severity-low", bg: "bg-severity-low/10", border: "border-severity-low/20", badge: "bg-severity-low/10 text-severity-low", pin: "#8DA47E", pulse: "animate-ping bg-severity-low/30" },
  medium: { text: "text-severity-medium", bg: "bg-severity-medium/10", border: "border-severity-medium/20", badge: "bg-severity-medium/10 text-severity-medium", pin: "#E6B861", pulse: "animate-ping bg-severity-medium/30" },
  high: { text: "text-severity-high", bg: "bg-severity-high/10", border: "border-severity-high/20", badge: "bg-severity-high/10 text-severity-high", pin: "#D48D63", pulse: "animate-ping bg-severity-high/30" }
};

function getSeverityConfig(severity: number) {
  if (severity <= 2) return SEVERITY_COLORS.low;
  if (severity === 3) return SEVERITY_COLORS.medium;
  return SEVERITY_COLORS.high;
}

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  garbage: "Garbage Pile",
  open_drain: "Open Drain",
  air_smoke: "Air & Smoke",
  water_pollution: "Water Pollution",
  debris: "Construction Debris",
  other: "Other Hotspot"
};

export default function DashboardTab({ reports, onRefresh, isLoading }: DashboardTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  // Center coordinate calculation - defaults to average of markers or San Francisco
  const mapCenter: [number, number] = useMemo(() => {
    if (reports.length === 0) return [37.7749, -122.4194];
    const avgLat = reports.reduce((acc, r) => acc + r.lat, 0) / reports.length;
    const avgLng = reports.reduce((acc, r) => acc + r.lng, 0) / reports.length;
    return [avgLat, avgLng];
  }, [reports]);

  // Generate Leaflet div icon with custom color and pulse animation
  const createCustomIcon = (severity: number) => {
    const config = getSeverityConfig(severity);
    return L.divIcon({
      className: "custom-leaflet-pin",
      html: `
        <div class="relative flex items-center justify-center w-8 h-8">
          <span class="absolute inline-flex h-full w-full rounded-full opacity-75 ${config.pulse}"></span>
          <div class="relative flex items-center justify-center w-5 h-5 rounded-full border-2 border-white shadow-lg" style="background-color: ${config.pin}">
            <div class="w-1.5 h-1.5 rounded-full bg-white"></div>
          </div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -10]
    });
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const total = reports.length;
    if (total === 0) {
      return { total: 0, avgSeverity: 0, urgent: 0, topCategory: "None" };
    }
    const avgSeverity = (reports.reduce((acc, r) => acc + r.severity, 0) / total).toFixed(1);
    const urgent = reports.filter((r) => r.severity >= 4).length;

    const categoryCounts: Record<string, number> = {};
    reports.forEach((r) => {
      categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
    });

    let topCat = "None";
    let maxCount = 0;
    Object.entries(categoryCounts).forEach(([cat, count]) => {
      if (count > maxCount) {
        maxCount = count;
        topCat = CATEGORY_LABELS[cat as ReportCategory] || cat;
      }
    });

    return { total, avgSeverity, urgent, topCategory: topCat };
  }, [reports]);

  // Filtering reports
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const matchesSearch =
        r.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.recommended_action.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesCategory = selectedCategory === "all" || r.category === selectedCategory;
      
      let matchesSeverity = true;
      if (selectedSeverity !== "all") {
        if (selectedSeverity === "low") matchesSeverity = r.severity <= 2;
        else if (selectedSeverity === "medium") matchesSeverity = r.severity === 3;
        else if (selectedSeverity === "high") matchesSeverity = r.severity >= 4;
      }

      return matchesSearch && matchesCategory && matchesSeverity;
    });
  }, [reports, searchTerm, selectedCategory, selectedSeverity]);

  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div id="metric-total" className="bg-white p-5 rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] flex items-center space-x-4">
          <div className="p-3.5 rounded-2xl bg-[#F1F3EB] text-natural-primary shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-natural-muted font-bold uppercase tracking-widest">Total Hotspots</p>
            <h3 className="font-serif text-2xl font-bold text-natural-text mt-0.5">{stats.total}</h3>
          </div>
        </div>

        <div id="metric-avg-severity" className="bg-white p-5 rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] flex items-center space-x-4">
          <div className="p-3.5 rounded-2xl bg-severity-medium/10 text-severity-medium shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-natural-muted font-bold uppercase tracking-widest">Avg Severity</p>
            <h3 className="font-serif text-2xl font-bold text-natural-text mt-0.5">{stats.avgSeverity} <span className="font-sans text-xs font-normal text-natural-muted">/ 5</span></h3>
          </div>
        </div>

        <div id="metric-urgent" className="bg-white p-5 rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] flex items-center space-x-4">
          <div className="p-3.5 rounded-2xl bg-severity-high/10 text-severity-high shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-natural-muted font-bold uppercase tracking-widest">Urgent Risks</p>
            <h3 className="font-serif text-2xl font-bold text-natural-text mt-0.5">{stats.urgent}</h3>
          </div>
        </div>

        <div id="metric-top-cat" className="bg-white p-5 rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] flex items-center space-x-4">
          <div className="p-3.5 rounded-2xl bg-[#F1F3EB] text-natural-primary shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-natural-muted font-bold uppercase tracking-widest">Top Category</p>
            <h3 className="font-serif text-base font-bold text-natural-text mt-0.5 truncate max-w-[130px]" title={stats.topCategory}>
              {stats.topCategory}
            </h3>
          </div>
        </div>
      </div>

      {/* Main Map & Filter Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive Map */}
        <div id="map-card" className="lg:col-span-2 bg-white rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-5 flex flex-col h-[450px]">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-serif text-lg font-bold text-natural-text flex items-center">
              <MapPin className="w-4 h-4 mr-2 text-natural-primary" /> Hotspot Geography
            </h3>
            <span className="text-[10px] uppercase font-bold tracking-widest text-natural-muted">OSM Live Environment Map</span>
          </div>
          <div className="flex-1 relative rounded-2xl overflow-hidden border border-natural-border-light">
            <MapContainer center={mapCenter} zoom={13} style={{ height: "100%", width: "100%" }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {filteredReports.map((report) => (
                <Marker
                  key={report.id}
                  position={[report.lat, report.lng]}
                  icon={createCustomIcon(report.severity)}
                >
                  <Popup>
                    <div className="p-1 min-w-[200px]">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {CATEGORY_LABELS[report.category]}
                        </span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getSeverityConfig(report.severity).badge}`}>
                          Sev {report.severity}
                        </span>
                      </div>
                      <img
                        src={report.photo_url}
                        alt="Pollution Report"
                        className="w-full h-24 object-cover rounded mb-2 border border-slate-100 cursor-zoom-in"
                        onClick={() => setSelectedPhoto(report.photo_url)}
                      />
                      <p className="text-xs text-slate-800 font-medium leading-tight mb-1">{report.description}</p>
                      <p className="text-[10px] text-slate-500 italic">Action: {report.recommended_action}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
            </div>
          </div>

          {/* Filters Sidebar/Card */}
          <div id="filter-card" className="bg-white rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-6 space-y-4">
            <h3 className="font-serif text-lg font-bold text-natural-text flex items-center">
              <Filter className="w-4 h-4 mr-2 text-natural-primary" /> Filters & Controls
            </h3>

            {/* Keyword search */}
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-natural-muted">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search descriptions..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-natural-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-natural-primary focus:border-natural-primary text-natural-text"
              />
            </div>

            {/* Category selection */}
            <div>
              <label className="block text-[10px] font-bold text-natural-muted uppercase tracking-widest mb-1.5">Pollution Type</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full py-2 px-3 bg-white border border-natural-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-natural-primary focus:border-natural-primary text-natural-text"
              >
                <option value="all">All Categories</option>
                <option value="garbage">Garbage Pile</option>
                <option value="open_drain">Open Drain</option>
                <option value="air_smoke">Air & Smoke</option>
                <option value="water_pollution">Water Pollution</option>
                <option value="debris">Construction Debris</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Severity selection */}
            <div>
              <label className="block text-[10px] font-bold text-natural-muted uppercase tracking-widest mb-1.5">Severity Tier</label>
              <select
                value={selectedSeverity}
                onChange={(e) => setSelectedSeverity(e.target.value)}
                className="w-full py-2 px-3 bg-white border border-natural-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-natural-primary focus:border-natural-primary text-natural-text"
              >
                <option value="all">All Severities</option>
                <option value="low">Low (Sev 1-2)</option>
                <option value="medium">Medium (Sev 3)</option>
                <option value="high">High/Urgent (Sev 4-5)</option>
              </select>
            </div>

            {/* Helper card */}
            <div className="p-4 bg-[#F1F3EB] rounded-2xl border border-[#8DA47E]/20 text-xs text-natural-muted flex items-start space-x-2.5">
              <Clock className="w-4 h-4 text-natural-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-serif font-bold text-natural-primary">Citizen Response Center</p>
                <p className="mt-0.5 leading-relaxed">High severity issues are automatically flagged for emergency dispatch. Use the filters to drill down into urgent hot zones.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Hotspots List & Table */}
        <div id="hotspots-table-card" className="bg-white rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-serif text-lg font-bold text-natural-text">Ranked Pollution Hotspots</h3>
              <p className="text-xs text-natural-muted">Ordered by environmental severity risk indices</p>
            </div>
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="text-xs font-bold text-natural-primary hover:text-natural-primary-hover disabled:opacity-50"
            >
              {isLoading ? "Refreshing..." : "Refresh Live Feed"}
            </button>
          </div>

          {filteredReports.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-natural-border rounded-2xl">
              <AlertTriangle className="w-8 h-8 text-natural-muted/60 mx-auto mb-2" />
              <p className="text-sm font-medium text-natural-text">No matching hotspots found</p>
              <p className="text-xs text-natural-muted mt-0.5">Try widening your filters or report a new zone</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-natural-border-light text-[10px] font-bold text-natural-muted uppercase tracking-widest">
                    <th className="py-3.5 px-4">Hotspot / Photo</th>
                    <th className="py-3.5 px-4">Severity / Location</th>
                    <th className="py-3.5 px-4">Incident Description</th>
                    <th className="py-3.5 px-4">Recommended Municipal Action</th>
                    <th className="py-3.5 px-4 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-natural-light text-sm">
                  {filteredReports.map((report) => {
                    const config = getSeverityConfig(report.severity);
                    return (
                      <tr key={report.id} className="hover:bg-natural-light/20 transition">
                        <td className="py-4 px-4 flex items-center space-x-3">
                          <img
                            src={report.photo_url}
                            alt="Pollution preview"
                            className="w-12 h-12 rounded-xl object-cover border border-natural-border-light bg-natural-light cursor-zoom-in shrink-0"
                            onClick={() => setSelectedPhoto(report.photo_url)}
                          />
                          <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-natural-muted">
                              {CATEGORY_LABELS[report.category] || report.category}
                            </span>
                            <div className="text-[10px] text-natural-muted mt-0.5 flex items-center">
                              <Clock className="w-3 h-3 mr-1 text-natural-muted" />
                              {new Date(report.timestamp).toLocaleDateString()}
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <div className="flex flex-col space-y-1">
                            <span className={`inline-self-start text-[10px] font-extrabold px-2 py-0.5 rounded-md ${config.badge}`}>
                              Severity {report.severity}
                            </span>
                            <span className="text-[10px] text-natural-muted font-mono">
                              {report.lat.toFixed(4)}, {report.lng.toFixed(4)}
                            </span>
                          </div>
                        </td>

                        <td className="py-4 px-4 font-medium text-natural-text max-w-xs truncate" title={report.description}>
                          {report.description}
                        </td>

                        <td className="py-4 px-4 text-natural-muted italic max-w-xs truncate" title={report.recommended_action}>
                          {report.recommended_action}
                        </td>

                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() => setSelectedPhoto(report.photo_url)}
                            className="p-1.5 hover:bg-[#F1F3EB] rounded-lg text-natural-muted hover:text-natural-primary"
                            title="Zoom Image"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Fullscreen Photo Modal */}
        {selectedPhoto && (
          <div
            id="photo-modal"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-natural-text/80 backdrop-blur-xs transition animate-fadeIn"
            onClick={() => setSelectedPhoto(null)}
          >
            <div className="relative max-w-3xl max-h-[85vh] bg-white rounded-[32px] border border-natural-border overflow-hidden shadow-2xl p-3" onClick={(e) => e.stopPropagation()}>
              <img
                src={selectedPhoto}
                alt="Enlarged hotspot pollution source"
                className="max-w-full max-h-[72vh] object-contain rounded-2xl border border-natural-border-light"
              />
              <div className="p-4 text-center">
                <button
                  onClick={() => setSelectedPhoto(null)}
                  className="px-6 py-2 bg-natural-primary text-white rounded-xl text-xs font-bold hover:bg-natural-primary-hover shadow-lg shadow-natural-primary/15 transition cursor-pointer"
                >
                  Close Zoom View
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}
