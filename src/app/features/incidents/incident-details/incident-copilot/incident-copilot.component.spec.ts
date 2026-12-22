import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { IncidentCopilotComponent } from './incident-copilot.component';
import { CopilotService } from '../../../../core/services/copilot.service';
import { IncidentService } from '../../../../core/services/incident.service';
import { KnowledgeService } from '../../../../core/services/knowledge.service';
import { IncidentCategory, IncidentDto, IncidentPriority, IncidentSource, IncidentStatus } from '../../../../core/models/incident.model';
import { KnowledgeVisibility } from '../../../../core/models/knowledge.model';

const incident = (status: IncidentStatus): IncidentDto => ({
  id: 'inc-1', title: 'VPN down', description: 'No VPN', priority: IncidentPriority.High, status,
  category: IncidentCategory.Network, source: IncidentSource.Manual, createdByUserId: 'r', assignedToUserId: 'me',
  createdAtUtc: new Date().toISOString(), updatedAtUtc: null, resolvedAtUtc: null, aiSummary: null,
  aiSuggestedResolution: null, aiConfidenceScore: null, comments: []
});
const ok = <T>(data: T) => of({ success: true, message: '', errors: null, data });

describe('IncidentCopilotComponent', () => {
  let fixture: ComponentFixture<IncidentCopilotComponent>;
  let copilot: jasmine.SpyObj<CopilotService>;
  let incidents: jasmine.SpyObj<IncidentService>;
  let knowledge: jasmine.SpyObj<KnowledgeService>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const button = (label: string) => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
    .find(b => b.textContent!.includes(label))!;

  const setup = (status: IncidentStatus) => {
    copilot = jasmine.createSpyObj<CopilotService>('CopilotService', ['ask', 'draftReply', 'draftPostmortem']);
    incidents = jasmine.createSpyObj<IncidentService>('IncidentService', ['addComment']);
    knowledge = jasmine.createSpyObj<KnowledgeService>('KnowledgeService', ['createArticle']);
    TestBed.configureTestingModule({
      imports: [IncidentCopilotComponent],
      providers: [provideRouter([]), { provide: CopilotService, useValue: copilot },
        { provide: IncidentService, useValue: incidents }, { provide: KnowledgeService, useValue: knowledge }]
    });
    fixture = TestBed.createComponent(IncidentCopilotComponent);
    fixture.componentRef.setInput('incident', incident(status));
    fixture.detectChanges();
  };

  it('sends the question with the conversation and shows the answer with its tools and sources', () => {
    setup(IncidentStatus.InProgress);
    copilot.ask.and.returnValue(ok({
      answer: 'Probably an expired certificate [article: VPN].', generatedBy: 'llm' as const, model: 'gpt-test',
      toolsUsed: ['search_knowledge'], sources: [{ type: 'article' as const, id: 'a1', title: 'VPN certificate' }], injectionWarning: false
    }));

    button('What is the most likely cause?').click();
    fixture.detectChanges();

    expect(copilot.ask).toHaveBeenCalledWith('inc-1', [{ role: 'user', content: 'What is the most likely cause?' }]);
    expect(text()).toContain('AI answer · check before acting · gpt-test');
    expect(text()).toContain('searched the knowledge base');
    expect(text()).toContain('VPN certificate');
  });

  it('posts an edited reply draft only when asked', () => {
    setup(IncidentStatus.InProgress);
    copilot.draftReply.and.returnValue(ok({ kind: 'reply' as const, title: 'Update', content: 'Hello, we are on it.', generatedBy: 'template' as const, model: '' }));
    incidents.addComment.and.returnValue(ok(incident(IncidentStatus.InProgress)));

    button('Draft a reply').click();
    fixture.detectChanges();
    expect(incidents.addComment).not.toHaveBeenCalled();
    expect(text()).toContain('Template filled with the incident data');

    fixture.componentInstance.draftText = 'Hello, we are on it. Fix expected today.';
    button('Post as comment').click();
    fixture.detectChanges();

    expect(incidents.addComment).toHaveBeenCalledWith('inc-1', 'Hello, we are on it. Fix expected today.');
    expect(text()).toContain('Reply posted as a comment.');
  });

  it('offers a post-mortem once resolved and saves it as a staff-only article', () => {
    setup(IncidentStatus.InProgress);
    expect(button('Draft a post-mortem')).toBeUndefined();

    fixture.componentRef.setInput('incident', incident(IncidentStatus.Resolved));
    fixture.detectChanges();
    copilot.draftPostmortem.and.returnValue(ok({ kind: 'postmortem' as const, title: 'Post-mortem: VPN down', content: '# Post-mortem: VPN down\n## Timeline', generatedBy: 'llm' as const, model: 'gpt-test' }));
    knowledge.createArticle.and.returnValue(ok({ id: 'art-9', title: 'Post-mortem: VPN down', content: 'x', category: IncidentCategory.Network,
      visibility: KnowledgeVisibility.Internal, createdByUserId: 'me', createdAtUtc: '', updatedAtUtc: null }));

    button('Draft a post-mortem').click();
    fixture.detectChanges();
    button('Save to knowledge base').click();
    fixture.detectChanges();

    expect(knowledge.createArticle).toHaveBeenCalledWith(jasmine.objectContaining({
      title: 'Post-mortem: VPN down', category: IncidentCategory.Network, visibility: KnowledgeVisibility.Internal
    }));
    expect(text()).toContain('Open the article');
  });
});
