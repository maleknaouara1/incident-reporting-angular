export type IntegrationEventState = 'pending' | 'delivered' | 'failed';

export interface IntegrationEventSummaryDto {
  id: string;
  type: string;
  incidentId: string | null;
  occurredAtUtc: string;
  state: IntegrationEventState;
  attempts: number;
  nextAttemptAtUtc: string | null;
  lastStatusCode: number | null;
  lastError: string | null;
}

export interface AutomationStatusDto {
  enabled: boolean;
  webhookConfigured: boolean;
  signingConfigured: boolean;
  inboundKeyConfigured: boolean;
  sinceUtc: string;
  pending: number;
  delivered: number;
  failed: number;
  lastDeliveredAtUtc: string | null;
  recent: IntegrationEventSummaryDto[];
}
