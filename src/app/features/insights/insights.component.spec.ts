import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { InsightsComponent } from './insights.component';
import { InsightsService } from '../../core/services/insights.service';
import { ExternalSignalKind, TrendsDto, WatchDto } from '../../core/models/insights.model';
import { IncidentCategory, IncidentPriority, IncidentStatus } from '../../core/models/incident.model';

const trends: TrendsDto = {
  days: 30, fromUtc: '2026-11-19T00:00:00Z', created: 12, resolved: 8, createdChangePercent: 50, meanHoursToResolve: 5.5,
  slaResponseCompliance: 0.75, slaResolutionCompliance: 0.9,
  daily: [{ date: '2026-12-17', created: 3, resolved: 1 }, { date: '2026-12-18', created: 5, resolved: 4 }],
  categories: [{ category: IncidentCategory.Network, count: 6, previousCount: 2 }, { category: IncidentCategory.Access, count: 2, previousCount: 2 }],
  resolutionByPriority: [{ priority: IncidentPriority.Critical, resolved: 2, meanHours: 1.5 }],
  topics: [{ label: 'vpn · network', count: 5, recent: 4, emerging: true, examples: [
    { id: 'c3d0145f-0000-0000-0000-000000000000', title: 'VPN en panne', priority: IncidentPriority.High, status: IncidentStatus.New, category: IncidentCategory.Network, createdByUserId: 'u', createdAtUtc: '2026-12-18T08:00:00Z' }] }],
  majorIncidents: []
};

const watch: WatchDto = {
  providerIncidents: [{ id: 's1', kind: ExternalSignalKind.ProviderStatus, source: 'Cloudflare', externalKey: 'k', title: 'CDN errors', description: null,
    severity: 'major', url: 'https://www.cloudflarestatus.com/incidents/k', components: ['CDN'], relevant: true, startedAtUtc: '2026-12-18T07:00:00Z', resolvedAtUtc: null }],
  vulnerabilities: [{ id: 's2', kind: ExternalSignalKind.Vulnerability, source: 'CISA KEV', externalKey: 'CVE-2026-1111', title: 'Fortinet FortiOS: overflow',
    description: null, severity: 'ransomware', url: 'https://nvd.nist.gov/vuln/detail/CVE-2026-1111', components: ['Fortinet'], relevant: true, startedAtUtc: '2026-12-17T00:00:00Z', resolvedAtUtc: null }],
  technologyWatchlist: ['Fortinet', 'Cloudflare']
};

describe('InsightsComponent', () => {
  let fixture: ComponentFixture<InsightsComponent>;
  let service: jasmine.SpyObj<InsightsService>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    service = jasmine.createSpyObj<InsightsService>('InsightsService', ['getTrends', 'getWatch']);
    service.getTrends.and.returnValue(of({ success: true, message: '', errors: null, data: trends }));
    service.getWatch.and.returnValue(of({ success: true, message: '', errors: null, data: watch }));
    TestBed.configureTestingModule({ imports: [InsightsComponent], providers: [provideRouter([]), { provide: InsightsService, useValue: service }] });
    fixture = TestBed.createComponent(InsightsComponent);
    fixture.detectChanges();
  });

  it('shows the period figures, rising categories and emerging problems', () => {
    expect(service.getTrends).toHaveBeenCalledWith(30);
    expect(text()).toContain('+50% vs previous 30 days');
    expect(text()).toContain('75%');
    expect(text()).toContain('+200%');
    expect(text()).toContain('emerging · 4 this week');
    expect(text()).toContain('VPN en panne');
  });

  it('shows ongoing provider incidents and exploited vulnerabilities in the stack', () => {
    expect(text()).toContain('Cloudflare');
    expect(text()).toContain('CVE-2026-1111');
    expect(text()).toContain('in your stack');
    expect(text()).toContain('ransomware');
  });

  it('offers the chart data as a table', () => {
    const toggle = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(b => b.textContent!.includes('Show as table'))!;
    toggle.click();
    fixture.detectChanges();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('app-daily-chart tbody tr');
    expect(rows.length).toBe(2);
  });
});
