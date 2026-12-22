import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { CopilotService } from '../../../../core/services/copilot.service';
import { IncidentService } from '../../../../core/services/incident.service';
import { KnowledgeService } from '../../../../core/services/knowledge.service';
import { CopilotMessage, CopilotReply, Draft } from '../../../../core/models/copilot.model';
import { IncidentDto, IncidentStatus } from '../../../../core/models/incident.model';
import { KnowledgeVisibility } from '../../../../core/models/knowledge.model';

interface Turn extends CopilotMessage {
  reply?: CopilotReply;
}

const TOOL_LABELS: Record<string, string> = {
  search_knowledge: 'searched the knowledge base',
  get_similar_incidents: 'looked at similar incidents',
  get_related: 'checked outside events and major incident links'
};

// Engineer copilot: questions about this incident, and drafts a person edits before anything is posted or saved
@Component({
  selector: 'app-incident-copilot',
  imports: [FormsModule, RouterLink],
  templateUrl: './incident-copilot.component.html',
  styleUrl: './incident-copilot.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class IncidentCopilotComponent {
  private copilotService = inject(CopilotService);
  private incidentService = inject(IncidentService);
  private knowledgeService = inject(KnowledgeService);
  private destroyRef = inject(DestroyRef);

  @Input({ required: true }) incident!: IncidentDto;
  @Output() incidentChange = new EventEmitter<IncidentDto>();

  readonly suggestions = [
    'What is the most likely cause?',
    'What should I check first?',
    'Has this happened before, and how was it fixed?',
    'Summarize this incident for my manager.'
  ];

  turns: Turn[] = [];
  question = '';
  isAsking = false;
  errorMessage = '';

  draft: Draft | null = null;
  draftText = '';
  isDrafting = false;
  isSaving = false;
  draftMessage = '';
  savedArticleId: string | null = null;

  get isResolved(): boolean {
    return this.incident.status === IncidentStatus.Resolved || this.incident.status === IncidentStatus.Closed;
  }

  toolLabel(tool: string): string {
    return TOOL_LABELS[tool] ?? tool;
  }

  ask(text?: string): void {
    const content = (text ?? this.question).trim();
    if (!content || this.isAsking) {
      return;
    }
    this.turns = [...this.turns, { role: 'user', content }];
    this.question = '';
    this.isAsking = true;
    this.errorMessage = '';

    // The API keeps no conversation: the last exchanges are sent each time
    const history: CopilotMessage[] = this.turns.slice(-10).map(t => ({ role: t.role, content: t.content }));
    this.copilotService.ask(this.incident.id, history)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAsking = false;
          const reply = response.data;
          if (reply) {
            this.turns = [...this.turns, { role: 'assistant', content: reply.answer, reply }];
          }
        },
        error: (err: HttpErrorResponse) => {
          this.isAsking = false;
          this.errorMessage = err.status === 429
            ? 'Too many questions in a short time; try again in a minute.'
            : err.error?.message || 'The copilot could not answer.';
        }
      });
  }

  makeDraft(kind: 'reply' | 'postmortem'): void {
    if (this.isDrafting) {
      return;
    }
    this.isDrafting = true;
    this.draftMessage = '';
    this.savedArticleId = null;
    const request = kind === 'reply'
      ? this.copilotService.draftReply(this.incident.id)
      : this.copilotService.draftPostmortem(this.incident.id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isDrafting = false;
        this.draft = response.data ?? null;
        this.draftText = this.draft?.content ?? '';
      },
      error: (err: HttpErrorResponse) => {
        this.isDrafting = false;
        this.draftMessage = err.error?.message || 'The draft could not be prepared.';
      }
    });
  }

  discardDraft(): void {
    this.draft = null;
    this.draftText = '';
  }

  // The reply becomes a comment only when the Engineer clicks, after editing it
  postReply(): void {
    const message = this.draftText.trim();
    if (!message || message.length > 2000 || this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.incidentService.addComment(this.incident.id, message)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving = false;
          this.draft = null;
          this.draftMessage = 'Reply posted as a comment.';
          if (response.data) this.incidentChange.emit(response.data);
        },
        error: () => {
          this.isSaving = false;
          this.draftMessage = 'The reply could not be posted.';
        }
      });
  }

  // The post-mortem becomes a staff-only article, which then feeds the suggestions
  savePostmortem(): void {
    const content = this.draftText.trim();
    if (!this.draft || content.length < 10 || this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.knowledgeService.createArticle({
      title: this.draft.title,
      content,
      category: this.incident.category,
      visibility: KnowledgeVisibility.Internal
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSaving = false;
        this.draft = null;
        this.savedArticleId = response.data?.id ?? null;
        this.draftMessage = 'Post-mortem saved to the knowledge base (staff only).';
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving = false;
        this.draftMessage = err.error?.message || 'The post-mortem could not be saved.';
      }
    });
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.ask();
    }
  }
}
