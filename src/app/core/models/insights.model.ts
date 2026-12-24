import { IncidentCategory, IncidentPriority, IncidentStatus } from './incident.model';

export const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';

// Replaces the author of incidents masked by the retention policy
export const FORMER_USER_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

export enum ExternalSignalKind {
  ProviderStatus = 1,
  Vulnerability = 2
}

export interface IncidentSummaryDto {
  id: string;
  title: string;
  priority: IncidentPriority;
  status: IncidentStatus;
  category: IncidentCategory;
  createdByUserId: string;
  createdAtUtc: string;
}

export interface ExternalSignalDto {
  id: string;
  kind: ExternalSignalKind;
  source: string;
  externalKey: string;
  title: string;
  description: string | null;
  severity: string;
  url: string | null;
  components: string[];
  relevant: boolean;
  startedAtUtc: string;
  resolvedAtUtc: string | null;
}

export interface RelatedIncidentsDto {
  parent: IncidentSummaryDto | null;
  children: IncidentSummaryDto[];
  externalSignals: ExternalSignalDto[];
}

export interface WatchDto {
  providerIncidents: ExternalSignalDto[];
  vulnerabilities: ExternalSignalDto[];
  technologyWatchlist: string[];
}

export interface DailyCountDto { date: string; created: number; resolved: number; }
export interface CategoryTrendDto { category: IncidentCategory; count: number; previousCount: number; }
export interface PriorityResolutionDto { priority: IncidentPriority; resolved: number; meanHours: number | null; }
export interface TopicDto { label: string; count: number; recent: number; emerging: boolean; examples: IncidentSummaryDto[]; }

export interface TrendsDto {
  days: number;
  fromUtc: string;
  created: number;
  resolved: number;
  createdChangePercent: number | null;
  meanHoursToResolve: number | null;
  slaResponseCompliance: number | null;
  slaResolutionCompliance: number | null;
  daily: DailyCountDto[];
  categories: CategoryTrendDto[];
  resolutionByPriority: PriorityResolutionDto[];
  topics: TopicDto[];
  majorIncidents: IncidentSummaryDto[];
}
