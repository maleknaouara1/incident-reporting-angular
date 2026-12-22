import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { InsightsService } from '../../core/services/insights.service';
import { CategoryTrendDto, ExternalSignalKind, TrendsDto, WatchDto } from '../../core/models/insights.model';
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '../../core/models/incident.model';
import { DailyChartComponent } from './daily-chart/daily-chart.component';

// Trends of the period, recurring problems, major incidents, and what happens outside
@Component({
  selector: 'app-insights',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, DecimalPipe, PercentPipe, DailyChartComponent],
  templateUrl: './insights.component.html',
  styleUrl: './insights.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class InsightsComponent implements OnInit {
  private insightsService = inject(InsightsService);
  private destroyRef = inject(DestroyRef);

  readonly period = new FormControl(30, { nonNullable: true });
  readonly periods = [7, 30, 90];
  readonly categoryLabels = CATEGORY_LABELS;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly statusLabels = STATUS_LABELS;
  readonly ExternalSignalKind = ExternalSignalKind;

  trends: TrendsDto | null = null;
  watch: WatchDto | null = null;
  isLoading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.load();
    this.period.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadTrends());
  }

  load(): void {
    this.loadTrends();
    this.insightsService.getWatch()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (response) => (this.watch = response.data ?? null), error: () => (this.watch = null) });
  }

  loadTrends(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.insightsService.getTrends(Number(this.period.value))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.trends = response.data ?? null;
        },
        error: () => {
          this.isLoading = false;
          this.errorMessage = 'Trends could not be loaded.';
        }
      });
  }

  change(row: CategoryTrendDto): string {
    if (row.previousCount === 0) return row.count > 0 ? 'new' : '–';
    const percent = Math.round(((row.count - row.previousCount) * 100) / row.previousCount);
    return `${percent > 0 ? '+' : ''}${percent}%`;
  }

  rising(row: CategoryTrendDto): boolean {
    return row.count >= 2 && row.count > row.previousCount * 1.5;
  }
}
