import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { IncidentRegulatoryComponent } from './incident-regulatory.component';
import { ApiResponse } from '../../../../core/models/api-response.model';
import { RegulatoryService } from '../../../../core/services/regulatory.service';
import { IncidentCategory, IncidentDto } from '../../../../core/models/incident.model';
import { RegulatoryCaseDto, RegulatoryStep, RegulatoryStepDto } from '../../../../core/models/regulatory.model';

const HOUR = 3_600_000;
const inHours = (h: number) => new Date(Date.now() + h * HOUR).toISOString();
const step = (s: RegulatoryStep, due: number, sent = false, isLate = false): RegulatoryStepDto =>
  ({ step: s, dueAtUtc: inHours(due), sentAtUtc: sent ? inHours(-1) : null, reference: null, isLate });
const regulatoryCase = (...steps: RegulatoryStepDto[]): RegulatoryCaseDto =>
  ({ incidentId: 'a', incidentTitle: '', awareAtUtc: inHours(-1), reason: 'Data leak', declaredByUserId: 'u', withdrawnAtUtc: null, withdrawnReason: null, steps });
const answer = (data: RegulatoryCaseDto | null) => of<ApiResponse<RegulatoryCaseDto>>({ success: true, message: '', errors: null, data } as ApiResponse<RegulatoryCaseDto>);

describe('IncidentRegulatoryComponent', () => {
  let fixture: ComponentFixture<IncidentRegulatoryComponent>;
  let service: jasmine.SpyObj<RegulatoryService>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!;

  const show = (category: IncidentCategory, data: RegulatoryCaseDto | null) => {
    service = jasmine.createSpyObj<RegulatoryService>('RegulatoryService', ['get', 'declare', 'recordStep', 'withdraw']);
    service.get.and.returnValue(answer(data));
    TestBed.configureTestingModule({ imports: [IncidentRegulatoryComponent], providers: [{ provide: RegulatoryService, useValue: service }] });
    fixture = TestBed.createComponent(IncidentRegulatoryComponent);
    fixture.componentRef.setInput('incident', { id: 'a', category } as IncidentDto);
    fixture.detectChanges();
  };

  it('is offered on security incidents only', () => {
    show(IncidentCategory.Network, null);
    expect(text().trim()).toBe('');
    fixture.componentRef.setInput('incident', { id: 'b', category: IncidentCategory.Security } as IncidentDto);
    fixture.detectChanges();
    expect(text()).toContain('Declare significant');
  });

  it('tells what is late, near and sent', () => {
    show(IncidentCategory.Security, null);
    const c = fixture.componentInstance;
    expect(c.status(step(RegulatoryStep.EarlyWarning, -2))).toEqual({ text: 'Overdue by 2 h', tone: 'late' });
    expect(c.status(step(RegulatoryStep.EarlyWarning, 5)).tone).toBe('warn');
    expect(c.status(step(RegulatoryStep.EarlyWarning, 5, true))).toEqual({ text: 'Sent in time', tone: 'ok' });
    expect(c.status(step(RegulatoryStep.EarlyWarning, -5, true, true)).text).toBe('Sent late');
  });

  it('offers the final report only after the notification', () => {
    show(IncidentCategory.Security, regulatoryCase(step(RegulatoryStep.EarlyWarning, 20), step(RegulatoryStep.Notification, 70), step(RegulatoryStep.FinalReport, 800)));
    expect(text()).toContain('Record: Early warning');
    expect(text()).toContain('Record: Incident notification');
    expect(text()).not.toContain('Record: Final report');
  });

  it('keeps the form and shows the reason when the API refuses', () => {
    show(IncidentCategory.Security, null);
    const c = fixture.componentInstance;
    c.openDeclaration();
    c.reason = 'Customer data';
    service.declare.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'The awareness time cannot be in the future.', errors: [] } })));
    c.declare();
    fixture.detectChanges();
    expect(text()).toContain('cannot be in the future');
    expect(c.reason).toBe('Customer data');

    // A live update of the same incident does not close it either
    fixture.componentRef.setInput('incident', { id: 'a', category: IncidentCategory.Security, title: 'new' } as IncidentDto);
    fixture.detectChanges();
    expect(c.isDeclaring).toBeTrue();
  });
});
