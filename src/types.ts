export interface StatusHistoryItem {
  status: string;
  timestamp: string;
}

export interface Issue {
  id: string;
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  urgency: string;
  photo_url: string | null;
  ai_category: string | null;
  ai_severity: string | null;
  ai_analysis: string | null;
  ai_resolution_suggestion: string | null;
  status: 'Open' | 'In Progress' | 'Resolved';
  votes: number;
  reporter_id: string;
  reporter_name?: string;
  created_at: string;
  resolved_at: string | null;
  status_history: StatusHistoryItem[];
  voted_users?: string[];
  
  // Community Verification & Auditing
  comments?: { id: string; user_name: string; text: string; timestamp: string }[];
  supporting_angles?: string[];
  false_votes?: number;
  false_users?: string[];
  citizen_verified?: boolean;
  resolved_audit_confidence?: number;
  resolved_audit_reasoning?: string;

  // Rich Gemini AI Insights
  ai_priority_score?: number;
  ai_suggested_department?: string;
  ai_estimated_resolution_time?: string;
  ai_confidence?: number;
  ai_reasoning?: string;
  ai_suggested_resolution?: string;
}
