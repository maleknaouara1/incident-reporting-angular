export enum IncidentStatus {
  New = 1,
  Assigned = 2,
  InProgress = 3,
  Resolved = 4,
  Closed = 5
}

export enum IncidentPriority {
  Low = 1,
  Medium = 2,
  High = 3,
  Critical = 4
}

export enum IncidentCategory {
  Infrastructure = 1,
  Network = 2,
  Security = 3,
  Application = 4,
  Database = 5,
  Access = 6,
  Other = 99
}

// How the incident was reported
export enum IncidentSource {
  Manual = 1,
  Email = 2,
  // Created by the application (a major incident grouping a wave of reports)
  Detected = 3
}

export interface IncidentCommentDto {
  id: string;
  message: string;
  authorUserId: string;
  createdAtUtc: string;
}

export interface IncidentDto {
  id: string;
  title: string;
  description: string;
  priority: IncidentPriority;
  status: IncidentStatus;
  category: IncidentCategory;
  source: IncidentSource;
  // A major incident groups a wave of reports; a report points to it with parentIncidentId
  isMajor?: boolean;
  parentIncidentId?: string | null;
  createdByUserId: string;
  assignedToUserId: string | null;
  createdAtUtc: string;
  updatedAtUtc: string | null;
  resolvedAtUtc: string | null;
  // What fixed it, written when the incident is resolved
  resolutionNotes?: string | null;
  // SLA (absent when SLAs are disabled on the API)
  firstRespondedAtUtc?: string | null;
  slaResponseDueAtUtc?: string | null;
  slaResolutionDueAtUtc?: string | null;
  slaResponseBreached?: boolean;
  slaResolutionBreached?: boolean;
  aiSummary: string | null;
  aiSuggestedResolution: string | null;
  aiConfidenceScore: number | null;
  comments: IncidentCommentDto[];
}

export enum IncidentHistoryAction {
  Created = 1,
  AiAnalysisGenerated = 2,
  Assigned = 3,
  StatusChanged = 4,
  CommentAdded = 5,
  AttachmentAdded = 6,
  ClassificationChanged = 7,
  DuplicateReported = 8,
  SlaBreached = 9,
  AutomationNote = 10,
  MajorIncidentDetected = 11,
  LinkedToMajorIncident = 12,
  DetachedFromMajorIncident = 13,
  ResolvedWithMajorIncident = 14,
  RegulatoryStep = 15,
  PersonalDataMasked = 16
}

export interface IncidentHistoryDto {
  id: string;
  incidentId: string;
  action: IncidentHistoryAction;
  description: string | null;
  oldValue: string | null;
  newValue: string | null;
  changedByUserId: string | null;
  createdAtUtc: string;
}

export interface CreateIncidentRequest {
  title: string;
  description: string;
  // null: the AI triage decides
  priority: IncidentPriority | null;
  category: IncidentCategory | null;
}

// Staff correction of the AI / reporter classification
export interface ReclassifyIncidentRequest {
  category: IncidentCategory;
  priority: IncidentPriority;
}

export type IncidentSortField = 'createdAtUtc' | 'updatedAtUtc' | 'priority' | 'status' | 'title';

// Query string accepted by GET /api/incidents
export interface IncidentQuery {
  pageNumber?: number;
  pageSize?: number;
  status?: IncidentStatus | null;
  priority?: IncidentPriority | null;
  category?: IncidentCategory | null;
  assignedToUserId?: string | null;
  search?: string | null;
  sortBy?: IncidentSortField;
  sortDescending?: boolean;
}

// Mirrors the API's one-step workflow (IncidentService.IsValidTransition)
export const NEXT_STATUS: Partial<Record<IncidentStatus, IncidentStatus>> = {
  [IncidentStatus.Assigned]: IncidentStatus.InProgress,
  [IncidentStatus.InProgress]: IncidentStatus.Resolved,
  [IncidentStatus.Resolved]: IncidentStatus.Closed
};

export const PRIORITY_LABELS: Record<IncidentPriority, string> = {
  [IncidentPriority.Low]: 'Low',
  [IncidentPriority.Medium]: 'Medium',
  [IncidentPriority.High]: 'High',
  [IncidentPriority.Critical]: 'Critical'
};

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  [IncidentStatus.New]: 'New',
  [IncidentStatus.Assigned]: 'Assigned',
  [IncidentStatus.InProgress]: 'In Progress',
  [IncidentStatus.Resolved]: 'Resolved',
  [IncidentStatus.Closed]: 'Closed'
};

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  [IncidentCategory.Infrastructure]: 'Infrastructure',
  [IncidentCategory.Network]: 'Network',
  [IncidentCategory.Security]: 'Security',
  [IncidentCategory.Application]: 'Application',
  [IncidentCategory.Database]: 'Database',
  [IncidentCategory.Access]: 'Access',
  [IncidentCategory.Other]: 'Other'
};

// Turns a label map into [{ value, label }] options for <select>s
export const toOptions = <T extends number>(labels: Record<T, string>) =>
  (Object.entries(labels) as [string, string][]).map(([value, label]) => ({ value: Number(value) as T, label }));


