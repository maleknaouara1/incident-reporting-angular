import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnChanges, SimpleChanges, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { IncidentService } from '../../../../core/services/incident.service';
import { IncidentDto } from '../../../../core/models/incident.model';
import { KnowledgeResultDto, ResolutionSuggestionDto } from '../../../../core/models/knowledge.model';
import { KnowledgeResultsComponent } from '../../../../shared/knowledge-results/knowledge-results.component';

// Similar past incidents for everyone (Reporters only see their own), and for staff an on-demand
// resolution proposed from solved incidents and articles, with its sources and a feedback button
@Component({
  selector: 'app-incident-knowledge',
  imports: [KnowledgeResultsComponent],
  templateUrl: './incident-knowledge.component.html',
  styleUrl: './incident-knowledge.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class IncidentKnowledgeComponent implements OnChanges {
  private incidentService = inject(IncidentService);
  private destroyRef = inject(DestroyRef);

  @Input({ required: true }) incident!: IncidentDto;
  @Input() isStaff = false;

  similar: KnowledgeResultDto[] = [];
  isLoadingSimilar = false;
  similarError = '';

  suggestion: ResolutionSuggestionDto | null = null;
  isLoadingSuggestion = false;
  suggestionError = '';
  feedback: boolean | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    const previous = changes['incident']?.previousValue as IncidentDto | undefined;
    if (changes['incident'] && previous?.id !== this.incident.id) {
      this.suggestion = null;
      this.feedback = null;
      this.loadSimilar();
    }
  }

  loadSimilar(): void {
    this.isLoadingSimilar = true;
    this.similarError = '';
    this.incidentService.getSimilar(this.incident.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoadingSimilar = false;
          this.similar = response.data ?? [];
        },
        error: (err: HttpErrorResponse) => {
          this.isLoadingSimilar = false;
          this.similarError = err.status === 429
            ? 'Too many searches, try again in a minute.'
            : 'Similar incidents could not be loaded.';
        }
      });
  }

  suggest(): void {
    if (this.isLoadingSuggestion) {
      return;
    }
    this.isLoadingSuggestion = true;
    this.suggestionError = '';
    this.feedback = null;
    this.incidentService.getSuggestion(this.incident.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoadingSuggestion = false;
          this.suggestion = response.data ?? null;
        },
        error: (err: HttpErrorResponse) => {
          this.isLoadingSuggestion = false;
          this.suggestionError = err.status === 429
            ? 'Too many requests, try again in a minute.'
            : err.error?.message || 'The suggestion could not be generated.';
        }
      });
  }

  sendFeedback(helpful: boolean): void {
    const decisionId = this.suggestion?.decisionId;
    if (!decisionId || this.feedback !== null) {
      return;
    }
    this.feedback = helpful;
    this.incidentService.sendSuggestionFeedback(this.incident.id, decisionId, helpful)
      .pipe(takeUntilDestroyed(this.destroyRef))
      // Feedback is best effort: allow another try if it failed
      .subscribe({ error: () => (this.feedback = null) });
  }

  get generatedByLabel(): string {
    switch (this.suggestion?.generatedBy) {
      case 'llm': return `Written by ${this.suggestion.model || 'an AI model'} from the sources below`;
      case 'extractive': return 'Quoted from similar solved cases (no AI model configured)';
      default: return '';
    }
  }
}
