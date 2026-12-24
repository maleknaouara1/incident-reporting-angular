export enum RegulatoryStep {
  EarlyWarning = 1,
  Notification = 2,
  FinalReport = 3
}

export const REGULATORY_STEP_LABELS: Record<RegulatoryStep, string> = {
  [RegulatoryStep.EarlyWarning]: 'Early warning (24 h)',
  [RegulatoryStep.Notification]: 'Incident notification (72 h)',
  [RegulatoryStep.FinalReport]: 'Final report (1 month)'
};

export interface RegulatoryStepDto {
  step: RegulatoryStep;
  dueAtUtc: string;
  sentAtUtc: string | null;
  reference: string | null;
  isLate: boolean;
}

export interface RegulatoryCaseDto {
  incidentId: string;
  incidentTitle: string;
  awareAtUtc: string;
  reason: string;
  declaredByUserId: string;
  withdrawnAtUtc: string | null;
  withdrawnReason: string | null;
  steps: RegulatoryStepDto[];
}
