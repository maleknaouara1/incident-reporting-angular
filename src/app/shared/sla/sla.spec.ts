import { formatDuration, slaView } from './sla';
import { IncidentCategory, IncidentDto, IncidentPriority, IncidentSource, IncidentStatus } from '../../core/models/incident.model';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const at = (minutesFromNow: number) => new Date(NOW + minutesFromNow * 60_000).toISOString();

const incident = (overrides: Partial<IncidentDto>): IncidentDto => ({
  id: 'i', title: 't', description: 'd', priority: IncidentPriority.Critical, status: IncidentStatus.New,
  category: IncidentCategory.Network, source: IncidentSource.Manual, createdByUserId: 'u', assignedToUserId: null,
  createdAtUtc: at(-10), updatedAtUtc: null, resolvedAtUtc: null, aiSummary: null, aiSuggestedResolution: null,
  aiConfidenceScore: null, comments: [],
  slaResponseDueAtUtc: at(5), slaResolutionDueAtUtc: at(230), ...overrides
});

describe('SLA view', () => {
  it('formats durations', () => {
    expect(formatDuration(5 * 60_000)).toBe('5 min');
    expect(formatDuration(130 * 60_000)).toBe('2 h 10 min');
    expect(formatDuration(-(26 * 60) * 60_000)).toBe('1 d 2 h');
  });

  it('counts down to the response until someone starts working', () => {
    expect(slaView(incident({}), NOW)).toEqual(jasmine.objectContaining({ label: 'Response in 5 min', tone: 'warn' }));
  });

  it('switches to the resolution target once work has started', () => {
    const view = slaView(incident({ firstRespondedAtUtc: at(-2), status: IncidentStatus.InProgress }), NOW)!;
    expect(view.label).toBe('Resolution in 3 h 50 min');
    expect(view.tone).toBe('ok');
  });

  it('shows how late an overdue incident is', () => {
    const view = slaView(incident({ slaResponseDueAtUtc: at(-25), slaResponseBreached: true }), NOW)!;
    expect(view.label).toBe('Response overdue 25 min');
    expect(view.tone).toBe('breach');
  });

  it('tells whether a finished incident met its SLA', () => {
    expect(slaView(incident({ status: IncidentStatus.Resolved }), NOW)!.label).toBe('SLA met');
    expect(slaView(incident({ status: IncidentStatus.Closed, slaResolutionBreached: true }), NOW)!.tone).toBe('late');
    expect(slaView(incident({ status: IncidentStatus.Resolved, slaResponseBreached: true }), NOW)!.label).toBe('Response was late');
  });

  it('shows nothing when the API has no SLA', () => {
    expect(slaView(incident({ slaResolutionDueAtUtc: null }), NOW)).toBeNull();
  });
});
