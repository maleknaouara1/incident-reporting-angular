import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AutomationComponent } from './automation.component';
import { AutomationService } from '../../../core/services/automation.service';
import { AutomationStatusDto } from '../../../core/models/automation.model';

const status = (overrides: Partial<AutomationStatusDto> = {}): AutomationStatusDto => ({
  enabled: true, webhookConfigured: true, signingConfigured: true, inboundKeyConfigured: true,
  sinceUtc: new Date().toISOString(), pending: 1, delivered: 12, failed: 1, lastDeliveredAtUtc: new Date().toISOString(),
  recent: [
    { id: 'e1', type: 'incident.sla_breached', incidentId: 'c3d0145f-0000-0000-0000-000000000000', occurredAtUtc: new Date().toISOString(),
      state: 'failed', attempts: 8, nextAttemptAtUtc: null, lastStatusCode: 502, lastError: 'HTTP 502: bad gateway' }
  ],
  ...overrides
});

describe('AutomationComponent', () => {
  let fixture: ComponentFixture<AutomationComponent>;
  let service: jasmine.SpyObj<AutomationService>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const button = (label: string) => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
    .find(b => b.textContent!.includes(label))!;

  const setup = (value: AutomationStatusDto) => {
    service = jasmine.createSpyObj<AutomationService>('AutomationService', ['getStatus', 'retry', 'sendTest']);
    service.getStatus.and.returnValue(of({ success: true, message: '', errors: null, data: value }));
    TestBed.configureTestingModule({
      imports: [AutomationComponent],
      providers: [provideRouter([]), { provide: AutomationService, useValue: service }]
    });
    fixture = TestBed.createComponent(AutomationComponent);
    fixture.detectChanges();
  };

  it('shows the counters and lets a failed event be retried', () => {
    setup(status());
    expect(text()).toContain('incident.sla_breached');
    expect(text()).toContain('HTTP 502: bad gateway');
    service.retry.and.returnValue(of({ success: true, message: 'The event will be sent again.', errors: null, data: true }));

    button('Retry').click();
    fixture.detectChanges();

    expect(service.retry).toHaveBeenCalledWith('e1');
    expect(text()).toContain('The event will be sent again.');
  });

  it('only allows a test event once everything is configured', () => {
    setup(status({ signingConfigured: false }));
    expect(button('Send test event').disabled).toBeTrue();
    expect(text()).toContain('deploy/README.md');
  });
});
