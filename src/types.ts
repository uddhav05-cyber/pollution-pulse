export type ReportCategory = 'garbage' | 'open_drain' | 'air_smoke' | 'water_pollution' | 'debris' | 'other';

export interface Report {
  id: string;
  category: ReportCategory;
  severity: number; // 1-5
  description: string;
  recommended_action: string;
  photo_url: string;
  lat: number;
  lng: number;
  timestamp: string; // ISO string
}

export interface ReportStats {
  total: number;
  byCategory: Record<string, number>;
  averageSeverity: number;
  urgentCount: number; // severity >= 4
}
