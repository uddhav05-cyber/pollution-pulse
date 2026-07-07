import React, { useState, useRef, useEffect } from "react";
import { Report, ReportCategory } from "../types";
import { Camera, MapPin, Upload, AlertTriangle, CheckCircle2, ShieldAlert, Sparkles, Navigation } from "lucide-react";

interface ReportTabProps {
  onReportCreated: (newReport: Report) => void;
}

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  garbage: "Garbage Pile",
  open_drain: "Open Drain",
  air_smoke: "Air & Smoke",
  water_pollution: "Water Pollution",
  debris: "Construction Debris",
  other: "Other"
};

const SEVERITY_DESCRIPTIONS = [
  "Minor / Clean-up can be scheduled in due course",
  "Moderate / Moderate cosmetic or physical clutter",
  "Elevated / Impeding local pathways or unpleasant odor",
  "High Risk / Poses localized hygiene or safety risks",
  "Urgent Risk / Immediate municipal intervention required"
];

export default function ReportTab({ onReportCreated }: ReportTabProps) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<"idle" | "fetching" | "success" | "denied" | "error">("idle");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successReport, setSuccessReport] = useState<Report | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-fetch geolocation on mount to make reporting fast and frictionless
  useEffect(() => {
    requestLocation();
  }, []);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus("error");
      setError("Geolocation is not supported by your browser.");
      return;
    }

    setLocationStatus("fetching");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setLocationStatus("success");
        setError(null);
      },
      (err) => {
        console.warn("Geolocation permission error:", err);
        setLocationStatus("denied");
        // Default to a fallback coordinates (e.g., Central San Francisco)
        setCoords({ lat: 37.7749, lng: -122.4194 });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setError(null);
    }
  };

  const triggerCamera = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) {
      setError("Please take or upload a photo of the hotspot first.");
      return;
    }
    if (!coords) {
      setError("Determining your location is required to flag hotspots accurately.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    // Dynamic telemetry log generator for high-end feel
    const stages = [
      "Optimizing photo dimensions and bytes...",
      "Analyzing image composition with Gemini 3.5 Flash Multimodal Vision...",
      "Extracting environmental severity and hazard classifications...",
      "Formulating practical municipal action recommendations...",
      "Synchronizing citizen report records..."
    ];

    let currentStage = 0;
    setSubmitProgress(stages[0]);
    const progressInterval = setInterval(() => {
      if (currentStage < stages.length - 1) {
        currentStage++;
        setSubmitProgress(stages[currentStage]);
      }
    }, 1800);

    try {
      const formData = new FormData();
      formData.append("photo", photo);
      formData.append("lat", coords.lat.toString());
      formData.append("lng", coords.lng.toString());

      // Call Express API endpoint
      const response = await fetch("/api/report", {
        method: "POST",
        body: formData
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${response.status}`);
      }

      const reportResult = await response.json();
      setSuccessReport(reportResult);
      onReportCreated(reportResult);

      // Reset state for new report
      setPhoto(null);
      setPhotoPreview(null);
    } catch (err: any) {
      clearInterval(progressInterval);
      console.error("Submission error:", err);
      setError(err.message || "Something went wrong while submitting the report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setSuccessReport(null);
    setPhoto(null);
    setPhotoPreview(null);
    setError(null);
    requestLocation();
  };

  // Manual Coordinates override for testing/flexibility if GPS fails
  const handleManualCoordChange = (field: "lat" | "lng", value: string) => {
    const num = parseFloat(value);
    if (!isNaN(num)) {
      setCoords((prev) => ({
        lat: field === "lat" ? num : prev?.lat ?? 37.7749,
        lng: field === "lng" ? num : prev?.lng ?? -122.4194
      }));
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      {successReport ? (
        /* Success Analysis Card */
        <div id="success-card" className="bg-white rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-8 space-y-6 animate-fadeIn text-natural-text">
          <div className="flex items-center space-x-3 text-severity-low">
            <CheckCircle2 className="w-8 h-8 shrink-0" />
            <div>
              <h3 className="font-serif text-xl font-bold text-natural-text">Hotspot Analyzed & Registered!</h3>
              <p className="text-xs text-natural-muted">Flagged in citizen dispatch queue.</p>
            </div>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-natural-border-light bg-natural-light h-56">
            <img
              src={successReport.photo_url}
              alt="Uploaded pollution"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 right-3 bg-natural-text/90 backdrop-blur-xs text-white px-2.5 py-1 rounded-lg text-[10px] font-mono flex items-center space-x-1">
              <MapPin className="w-3 h-3 text-severity-high" />
              <span>{successReport.lat.toFixed(4)}, {successReport.lng.toFixed(4)}</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-natural-light rounded-2xl border border-natural-border-light">
                <p className="text-[10px] font-bold text-natural-muted uppercase tracking-wider">Pollution Category</p>
                <p className="text-sm font-bold text-natural-text mt-1">{CATEGORY_LABELS[successReport.category]}</p>
              </div>
              <div className="p-3 bg-natural-light rounded-2xl border border-natural-border-light">
                <p className="text-[10px] font-bold text-natural-muted uppercase tracking-wider">Severity Index</p>
                <div className="flex items-center mt-1 space-x-1.5">
                  <span className={`text-xs font-extrabold px-1.5 py-0.5 rounded-md ${successReport.severity >= 4 ? "bg-severity-high/10 text-severity-high" : successReport.severity === 3 ? "bg-severity-medium/10 text-severity-medium" : "bg-severity-low/10 text-severity-low"}`}>
                    Level {successReport.severity} / 5
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#F1F3EB] rounded-2xl border border-[#8DA47E]/20 space-y-2">
              <div className="flex items-center space-x-1.5 text-natural-primary font-bold text-xs">
                <Sparkles className="w-4 h-4 shrink-0 text-severity-low" />
                <span className="font-serif italic text-sm">Gemini AI Vision Assessment</span>
              </div>
              <p className="text-sm text-natural-text italic leading-relaxed">
                "{successReport.description}"
              </p>
              <div className="border-t border-[#8DA47E]/10 pt-2 text-xs text-natural-muted flex items-start space-x-1">
                <span className="font-semibold text-natural-primary shrink-0">Recommended Response:</span>
                <span>{successReport.recommended_action}</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleReset}
            className="w-full py-4 bg-natural-primary hover:bg-natural-primary-hover text-white rounded-2xl font-bold text-sm shadow-lg shadow-natural-primary/10 active:scale-[0.98] transition cursor-pointer"
          >
            Report Another Incident
          </button>
        </div>
      ) : (
        /* Citizen Reporting Form */
        <form onSubmit={handleSubmit} className="bg-white rounded-[32px] border border-natural-border-light shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-8 space-y-6 text-natural-text">
          <div>
            <h3 className="font-serif text-2xl font-bold text-natural-text flex items-center">
              <Camera className="w-6 h-6 mr-2 text-natural-primary" /> Flag Hotspot
            </h3>
            <p className="text-xs text-natural-muted mt-1 leading-relaxed">
              Upload or snap a photo of garbage piles, construction debris, drainage blocks, or open smoke leaks.
            </p>
          </div>

          {/* Photo upload zone */}
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={triggerCamera}
            className={`relative border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition ${photoPreview ? "border-natural-primary/60 bg-natural-light/30" : "border-natural-border hover:border-natural-primary/50 hover:bg-natural-light"}`}
            style={{ minHeight: "220px" }}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handlePhotoChange}
              accept="image/*"
              capture="environment"
              className="hidden"
            />

            {photoPreview ? (
              <div className="w-full space-y-3">
                <img
                  src={photoPreview}
                  alt="Pollution upload preview"
                  className="w-full h-48 object-cover rounded-xl border border-natural-border-light shadow-xs"
                />
                <p className="text-xs text-natural-muted text-center font-medium">Click image or drop another file to replace</p>
              </div>
            ) : (
              <div className="text-center space-y-2.5">
                <div className="mx-auto w-12 h-12 bg-[#F1F0EA] rounded-full flex items-center justify-center text-natural-primary">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-natural-text">Click to Snap or Select Photo</p>
                  <p className="text-xs text-natural-muted mt-1">Supports drag-and-drop or camera uploads</p>
                </div>
              </div>
            )}
          </div>

          {/* Location status badge & manual coordinates overrides */}
          <div className="bg-natural-light p-4 rounded-2xl border border-natural-border-light space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-severity-high shrink-0" />
                <span className="text-xs font-semibold text-natural-text">Auto Geolocation Capturing</span>
              </div>
              <button
                type="button"
                onClick={requestLocation}
                disabled={locationStatus === "fetching"}
                className="text-xs font-bold text-natural-primary hover:text-natural-primary-hover disabled:opacity-50 flex items-center space-x-0.5"
              >
                <Navigation className="w-3 h-3 mr-0.5" />
                {locationStatus === "fetching" ? "Locating..." : "Retry GPS"}
              </button>
            </div>

            {locationStatus === "fetching" && (
              <div className="text-xs text-natural-muted flex items-center space-x-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-natural-primary animate-pulse"></span>
                <span>Accessing device GPS satellites...</span>
              </div>
            )}

            {locationStatus === "success" && coords && (
              <div className="text-xs text-severity-low font-medium flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Coordinates locked: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</span>
              </div>
            )}

            {(locationStatus === "denied" || locationStatus === "error") && (
              <div className="text-xs text-severity-medium font-medium leading-normal space-y-1">
                <p>⚠️ GPS permission denied or timed out. Falling back to default center.</p>
                <p className="text-natural-muted text-[10px]">You can manually override coordinates below for pinpoint reporting.</p>
              </div>
            )}

            {/* Custom Coordinates inputs */}
            {coords && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-natural-muted uppercase tracking-wider mb-1">Latitude Override</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={coords.lat}
                    onChange={(e) => handleManualCoordChange("lat", e.target.value)}
                    className="w-full bg-white px-2.5 py-1 border border-natural-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-natural-primary"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-natural-muted uppercase tracking-wider mb-1">Longitude Override</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={coords.lng}
                    onChange={(e) => handleManualCoordChange("lng", e.target.value)}
                    className="w-full bg-white px-2.5 py-1 border border-natural-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-natural-primary"
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-2xl flex items-start space-x-2 text-rose-600 text-xs">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Action button & Loading states */}
          <button
            type="submit"
            disabled={isSubmitting || !photo || !coords}
            className="w-full py-4 bg-natural-primary hover:bg-natural-primary-hover disabled:bg-natural-border disabled:text-natural-muted/60 text-white rounded-2xl font-bold text-sm shadow-lg shadow-natural-primary/10 active:scale-[0.98] transition cursor-pointer flex items-center justify-center space-x-2"
          >
            {isSubmitting ? (
              <div className="flex flex-col items-center py-1">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Analyzing Hotspot...</span>
                </div>
              </div>
            ) : (
              <>
                <Camera className="w-4 h-4" />
                <span>Analyze & Report Hotspot</span>
              </>
            )}
          </button>

          {isSubmitting && (
            <div className="space-y-1.5 animate-pulse">
              <p className="text-center text-xs font-semibold text-natural-primary uppercase tracking-wider">{submitProgress}</p>
              <div className="h-1 bg-natural-light rounded-full overflow-hidden">
                <div className="h-full bg-natural-primary rounded-full animate-progressBar"></div>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
