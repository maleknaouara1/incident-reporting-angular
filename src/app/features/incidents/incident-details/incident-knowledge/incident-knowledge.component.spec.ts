import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { IncidentKnowledgeComponent } from './incident-knowledge.component';
import { IncidentService } from '../../../../core/services/incident.service';
import { IncidentCategory, IncidentDto, IncidentPriority, IncidentSource, IncidentStatus } from '../../../../core/models/incident.model';
import { KnowledgeResultDto, KnowledgeSourceType, ResolutionSuggestionDto } from '../../../../core/models/knowledge.model';

const incident: IncidentDto = {
  id: 'inc-1', title: 'VPN down', description: 'No VPN', priority: IncidentPriority.High,
  status: IncidentStatus.InProgress, category: IncidentCategory.Network, source: IncidentSource.Manual,
  createdByUserId: 'r', assignedToUserId: null, createdAtUtc: new Date().toISOString(), updatedAtUtc: null,
  resolvedAtUtc: null, aiSummary: null, aiSuggestedResolution: null, aiConfidenceScore: null, comments: []
};

const solved: KnowledgeResultDto = {
  sourceType: KnowledgeSourceType.Incident, sourceId: 'old-1', title: 'VPN en panne', snippet: 'Le VPN ne marche plus',
  resolution: 'Service IKE relancé.', score: 0.82, category: IncidentCategory.Network, status: IncidentStatus.Resolved,
  createdAtUtc: new Date().toISOString()
};

const response = <T>(data: T) => of({ success: true, message: '', errors: null, data });

describe('IncidentKnowledgeComponent', () => {
  let fixture: ComponentFixture<IncidentKnowledgeComponent>;
  let service: jasmine.SpyObj<IncidentService>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const button = (label: string) => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
    .find(b => b.textContent!.includes(label))!;

  const setup = (isStaff: boolean) => {
    service = jasmine.createSpyObj<IncidentService>('IncidentService', ['getSimilar', 'getSuggestion', 'sendSuggestionFeedback']);
    service.getSimilar.and.returnValue(response([solved]));
    TestBed.configureTestingModule({
      imports: [IncidentKnowledgeComponent],
      providers: [provideRouter([]), { provide: IncidentService, useValue: service }]
    });
    fixture = TestBed.createComponent(IncidentKnowledgeComponent);
    fixture.componentRef.setInput('incident', incident);
    fixture.componentRef.setInput('isStaff', isStaff);
    fixture.detectChanges();
  };

  it('lists similar incidents with how they were fixed', () => {
    setup(false);
    expect(service.getSimilar).toHaveBeenCalledWith('inc-1');
    expect(text()).toContain('VPN en panne');
    expect(text()).toContain('Service IKE relancé.');
    expect(text()).toContain('82%');
    // Suggestions are for staff only
    expect(text()).not.toContain('Suggested resolution');
  });

  it('asks for a suggestion on demand, shows it with its sources and records feedback', () => {
    setup(true);
    expect(service.getSuggestion).not.toHaveBeenCalled();

    const suggestion: ResolutionSuggestionDto = {
      answer: 'Similar cases were handled like this:\n[1] VPN en panne: Service IKE relancé.',
      generatedBy: 'extractive', model: '', sources: [solved], decisionId: 'dec-1'
    };
    service.getSuggestion.and.returnValue(response(suggestion));
    service.sendSuggestionFeedback.and.returnValue(response(true));

    button('Suggest a resolution').click();
    fixture.detectChanges();

    expect(text()).toContain('AI suggestion');
    expect(text()).toContain('[1]');
    expect(text()).toContain('Quoted from similar solved cases');

    button('Yes').click();
    fixture.detectChanges();

    expect(service.sendSuggestionFeedback).toHaveBeenCalledWith('inc-1', 'dec-1', true);
    expect(text()).toContain('Thanks, your feedback');
  });
});
