import { IncidentDto, IncidentStatus } from '../../core/models/incident.model';

export type SlaTone = 'ok' | 'warn' | 'breach' | 'met' | 'late';

export interface SlaView {
  label: string;
  tone: SlaTone;
  title: string;
}

const MINUTE = 60_000;

export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(Math.abs(ms) / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours} h ${rest} min` : `${hours} h`;
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours ? `${days} d ${restHours} h` : `${days} d`;
}

// The target that matters now: the response until someone starts working, then the resolution
export function slaView(incident: IncidentDto, now = Date.now()): SlaView | null {
  if (!incident.slaResolutionDueAtUtc) {
    return null;
  }

  const finished = incident.status === IncidentStatus.Resolved || incident.status === IncidentStatus.Closed;
  if (finished) {
    if (incident.slaResolutionBreached) {
      return { label: 'Resolved late', tone: 'late', title: 'Resolved after its resolution target' };
    }
    if (incident.slaResponseBreached) {
      return { label: 'Response was late', tone: 'late', title: 'Resolved in time, but work started after the response target' };
    }
    return { label: 'SLA met', tone: 'met', title: 'Response and resolution within their SLA targets' };
  }

  const waitingForResponse = !incident.firstRespondedAtUtc && !!incident.slaResponseDueAtUtc;
  const kind = waitingForResponse ? 'Response' : 'Resolution';
  const dueIso = waitingForResponse ? incident.slaResponseDueAtUtc! : incident.slaResolutionDueAtUtc;
  const due = new Date(dueIso).getTime();
  const remaining = due - now;
  const breached = remaining <= 0 || (waitingForResponse ? !!incident.slaResponseBreached : !!incident.slaResolutionBreached);
  const title = `${kind} due ${new Date(dueIso).toLocaleString()}`;

  if (breached) {
    return { label: `${kind} overdue ${formatDuration(remaining)}`, tone: 'breach', title };
  }

  const window = due - new Date(incident.createdAtUtc).getTime();
  const tone: SlaTone = remaining <= Math.max(15 * MINUTE, window * 0.25) ? 'warn' : 'ok';
  return { label: `${kind} in ${formatDuration(remaining)}`, tone, title };
}
