import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { KnowledgeService } from '../../../core/services/knowledge.service';
import { AiQualityReportDto } from '../../../core/models/knowledge.model';
import { CATEGORY_LABELS, IncidentCategory } from '../../../core/models/incident.model';

// How well the AI does on real incidents: triage kept by people, fallbacks, attacks, suggestion feedback
@Component({
  selector: 'app-ai-quality',
  imports: [ReactiveFormsModule, PercentPipe, DecimalPipe],
  templateUrl: './ai-quality.component.html',
  styleUrl: './ai-quality.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AiQualityComponent implements OnInit {
  private knowledgeService = inject(KnowledgeService);
  private destroyRef = inject(DestroyRef);

  readonly period = new FormControl(30, { nonNullable: true });
  readonly periods = [7, 30, 90, 365];

  report: AiQualityReportDto | null = null;
  isLoading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.load();
    this.period.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
  }

  load(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.knowledgeService.getAiQuality(Number(this.period.value))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.report = response.data ?? null;
        },
        error: () => {
          this.isLoading = false;
          this.errorMessage = 'The AI quality report could not be loaded.';
        }
      });
  }

  get helpfulRate(): number | null {
    const r = this.report;
    if (!r) return null;
    const rated = r.helpfulSuggestions + r.unhelpfulSuggestions;
    return rated === 0 ? null : r.helpfulSuggestions / rated;
  }

  categoryLabel(category: IncidentCategory): string {
    return CATEGORY_LABELS[category] ?? String(category);
  }
}
