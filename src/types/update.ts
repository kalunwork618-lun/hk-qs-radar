export type SourceType = "government" | "news";

export type ChangeType = "new" | "revised";

export interface QsAnalysis {
  plain_summary: string;
  tender_impact: string;
  contract_vo_impact: string;
  preliminaries_risk: string;
  citations: string[];
}

export interface UpdateRecord {
  id: string;
  source_type: SourceType;
  department: string;
  doc_type: string;
  ref_no: string;
  title: string;
  publish_date: string; // YYYY-MM-DD
  effective_date: string | null; // YYYY-MM-DD | null
  change_type: ChangeType;
  trades: string[];
  original_url: string;
  content_hash: string;
  needs_manual_review: boolean;
  news_body?: string;
  qs_analysis: QsAnalysis;
}

export type SortOption = "publish_desc" | "effective_asc";

export interface UpdateFilterParams {
  q?: string;
  source?: "all" | SourceType;
  dept?: string;
  trade?: string;
  sort?: SortOption;
}

export interface RadarStats {
  lastUpdatedAt: string;
  weeklyGovCount: number;
  todayNewsCount: number;
  totalCount: number;
}
