import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AiQualityComponent } from './ai-quality.component';
import { KnowledgeService } from '../../../core/services/knowledge.service';
import { AiQualityReportDto } from '../../../core/models/knowledge.model';
import { IncidentCategory } from '../../../core/models/incident.model';

const report: AiQualityReportDto = {
  sinceUtc: new Date().toISOString(), triageDecisions: 20, triageAcceptanceRate: 0.75, categoryOverrides: 3,
  priorityOverrides: 4, fallbackDecisions: 2, injectionSuspected: 1, suggestions: 6, helpfulSuggestions: 3,
  unhelpfulSuggestions: 1,
  providers: [{ provider: 'Triage: rules', model: 'keyword-rules-v2', decisions: 20, averageLatencyMs: 0 }],
  categories: [{ category: IncidentCategory.Network, suggested: 8, kept: 6 }]
};

describe('AiQualityComponent', () => {
  let fixture: ComponentFixture<AiQualityComponent>;
  let service: jasmine.SpyObj<KnowledgeService>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    service = jasmine.createSpyObj<KnowledgeService>('KnowledgeService', ['getAiQuality']);
    service.getAiQuality.and.returnValue(of({ success: true, message: '', errors: null, data: report }));
    TestBed.configureTestingModule({
      imports: [AiQualityComponent],
      providers: [{ provide: KnowledgeService, useValue: service }]
    });
    fixture = TestBed.createComponent(AiQualityComponent);
    fixture.detectChanges();
  });

  it('shows the acceptance rate, attacks and suggestion feedback for the last 30 days', () => {
    expect(service.getAiQuality).toHaveBeenCalledWith(30);
    expect(text()).toContain('75%');
    expect(text()).toContain('Attempts to steer the AI');
    expect((fixture.nativeElement as HTMLElement).querySelector('.tile.alert')).not.toBeNull();
    // 3 useful out of 4 rated
    expect(text()).toContain('75%');
    expect(text()).toContain('Network');
    expect(text()).toContain('keyword-rules-v2');
  });

  it('reloads for another period', () => {
    fixture.componentInstance.period.setValue(7);
    expect(service.getAiQuality).toHaveBeenCalledWith(7);
  });
});
