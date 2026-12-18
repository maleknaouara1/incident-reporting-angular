import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { InsightsService } from '../../../../core/services/insights.service';
import { IncidentDto, PRIORITY_LABELS, STATUS_LABELS } from '../../../../core/models/incident.model';
import { ExternalSignalKind, RelatedIncidentsDto } from '../../../../core/models/insights.model';

// Major incident context: the reports it groups, the major incident a report belongs to
// (with a way to detach a wrong grouping), and outside events that may explain it
@Component({
  selector: 'app-incident-major',
  imports: [RouterLink, DatePipe],
  templateUrl: './incident-major.component.html',
  styleUrl: './incident-major.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class IncidentMajorComponent implements OnChanges {
  private insightsService = inject(InsightsService);
  private destroyRef = inject(DestroyRef);

  @Input({ required: true }) incident!: IncidentDto;
  @Input() isStaff = false;
  @Output() incidentChange = new EventEmitter<IncidentDto>();

  readonly ExternalSignalKind = ExternalSignalKind;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly statusLabels = STATUS_LABELS;

  related: RelatedIncidentsDto | null = null;
  errorMessage = '';
  isDetaching = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['incident'] && this.isStaff) {
      this.load();
    }
  }

  load(): void {
    this.insightsService.getRelated(this.incident.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => (this.related = response.data ?? null),
        error: () => (this.related = null)
      });
  }

  detach(): void {
    if (this.isDetaching || !confirm('Detach this report from the major incident? It will not be grouped again and will be handled on its own.')) {
      return;
    }
    this.isDetaching = true;
    this.errorMessage = '';
    this.insightsService.detach(this.incident.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isDetaching = false;
          if (response.data) this.incidentChange.emit(response.data);
        },
        error: (err) => {
          this.isDetaching = false;
          this.errorMessage = err.error?.message || 'The report could not be detached.';
        }
      });
  }

  get hasContent(): boolean {
    return !!this.incident.parentIncidentId || !!this.incident.isMajor || (this.related?.externalSignals.length ?? 0) > 0;
  }
}
