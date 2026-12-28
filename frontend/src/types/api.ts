export interface User {
  id: number;
  username: string;
  email?: string | null;
  created_at?: string | null;
}

export interface PatientProfile {
  age?: number | null;
  biological_sex?: string | null;
  allergies?: string | null;
  chronic_conditions?: string | null;
  medications?: string | null;
  preferred_language: string;
  updated_at?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DifferentialItem {
  condition: string;
  probability?: number | null;
  reason?: string | null;
}

export interface AssessmentData {
  disease: string;
  severity: 'mild' | 'moderate' | 'severe' | 'emergency' | 'unknown';
  confidence: number;
  confidence_label: 'high' | 'medium' | 'low' | 'very_low';
  summary?: string | null;
  reasoning?: string | null;
  symptoms: string[];
  differential_diagnoses: DifferentialItem[];
  care_steps: string[];
  warning_signs: string[];
  timeline?: string | null;
  prevention: string[];
}

export interface FileAttachmentPayload {
  name: string;
  size: number;
  type: string;
  content: string;
}

export interface ImageItem {
  title: string;
  query: string;
  url: string;
  source_url: string;
}

export interface FlowStep {
  title: string;
  detail: string;
  badge?: string | null;
}

export interface FlowMapData {
  title: string;
  steps: FlowStep[];
}

export interface ChatResponse {
  conversation_id: number;
  title: string;
  response: string;
  stage: 'gathering' | 'assessment' | 'education' | 'followup' | 'emergency';
  quick_replies: string[];
  assessment?: AssessmentData | null;
  images?: ImageItem[];
  flow_map?: FlowMapData | null;
  emergency: boolean;
  model_used: string;
  latency_ms: number;
  error?: string | null;
}

export interface MessageItem {
  id: number | string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  meta_json?: {
    stage?: string;
    quick_replies?: string[];
    emergency?: boolean;
    assessment?: AssessmentData | null;
    images?: ImageItem[];
    flow_map?: FlowMapData | null;
    attachments?: string[];
    model_used?: string;
    latency_ms?: number;
  } | null;
}

export interface ConversationSummary {
  id: number;
  title: string;
  has_assessment: boolean;
  severity?: string | null;
  updated_at: string;
  message_count: number;
}

export interface ConversationDetail {
  id: number;
  title: string;
  diagnosis_json?: AssessmentData | null;
  created_at: string;
  updated_at: string;
  messages: MessageItem[];
}

export interface HealthRecord {
  id: number;
  conversation_id?: number | null;
  diagnosis: string;
  severity: string;
  confidence?: number | null;
  raw_ehr_text?: string | null;
  details_json?: AssessmentData | null;
  timestamp: string;
}

export interface HealthStatus {
  status: string;
  app: string;
  version: string;
  ai_provider: string;
  model: string;
  nvidia_configured: boolean;
}
