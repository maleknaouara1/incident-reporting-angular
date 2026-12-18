import { IncidentCategory, IncidentStatus } from './incident.model';

export enum KnowledgeSourceType {
  Incident = 1,
  Article = 2
}

export enum KnowledgeVisibility {
  // Every signed-in user (self-service help)
  Public = 1,
  // Engineers and Admins only
  Internal = 2
}

export const VISIBILITY_LABELS: Record<KnowledgeVisibility, string> = {
  [KnowledgeVisibility.Public]: 'Everyone',
  [KnowledgeVisibility.Internal]: 'Staff only'
};

// A search hit: a past incident or an article, best passage only
export interface KnowledgeResultDto {
  sourceType: KnowledgeSourceType;
  sourceId: string;
  title: string;
  snippet: string;
  // How a past incident was solved
  resolution: string | null;
  // Cosine similarity, 0 to 1
  score: number;
  category: IncidentCategory | null;
  status: IncidentStatus | null;
  createdAtUtc: string;
}

export interface ResolutionSuggestionDto {
  answer: string;
  // "llm" (written by a model), "extractive" (quoted from similar cases) or "none"
  generatedBy: 'llm' | 'extractive' | 'none';
  model: string;
  // sources[0] is [1] in the answer
  sources: KnowledgeResultDto[];
  decisionId: string | null;
}

export interface KnowledgeArticleDto {
  id: string;
  title: string;
  content: string;
  category: IncidentCategory | null;
  visibility: KnowledgeVisibility;
  createdByUserId: string;
  createdAtUtc: string;
  updatedAtUtc: string | null;
}

export interface SaveKnowledgeArticleRequest {
  title: string;
  content: string;
  category: IncidentCategory | null;
  visibility: KnowledgeVisibility;
}

export interface AiQualityReportDto {
  sinceUtc: string;
  triageDecisions: number;
  triageAcceptanceRate: number | null;
  categoryOverrides: number;
  priorityOverrides: number;
  fallbackDecisions: number;
  injectionSuspected: number;
  suggestions: number;
  helpfulSuggestions: number;
  unhelpfulSuggestions: number;
  providers: { provider: string; model: string; decisions: number; averageLatencyMs: number }[];
  categories: { category: IncidentCategory; suggested: number; kept: number }[];
}
