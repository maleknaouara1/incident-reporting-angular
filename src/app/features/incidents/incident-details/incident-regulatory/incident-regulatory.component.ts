import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription } from 'rxjs';
import { ApiResponse } from '../../../../core/models/api-response.model';
import { IncidentCategory, IncidentDto } from '../../../../core/models/incident.model';
import { REGULATORY_STEP_LABELS, RegulatoryCaseDto, RegulatoryStep, RegulatoryStepDto } from '../../../../core/models/regulatory.model';
import { AuthService, UserRole } from '../../../../core/services/auth.service';
import { RegulatoryService } from '../../../../core/services/regulatory.service';
import { parseApiError } from '../../../../core/http/api-error';
import { formatDuration } from '../../../../shared/sla/sla';

// NIS2 follow-up (staff): declare a significant incident, see the deadlines, record what was sent
@Component({
  selector: 'app-incident-regulatory',
  imports: [DatePipe, FormsModule],
  templateUrl: './incident-regulatory.component.html',
  styleUrl: './incident-regulatory.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class IncidentRegulatoryComponent implements OnChanges {
  private service = inject(RegulatoryService);
  private destroyRef = inject(DestroyRef);

  @Input({ required: true }) incident!: IncidentDto;
  @Output() changed = new EventEmitter<void>();

  readonly isAdmin = inject(AuthService).hasRole(UserRole.Admin);
  readonly labels = REGULATORY_STEP_LABELS;

  regulatoryCase: RegulatoryCaseDto | null = null;
  isDeclaring = false;
  isWithdrawing = false;
  isSaving = false;
  errorMessage = '';
  reason = '';
  awareAt = '';
  reference = '';
  sentAt = '';
  private request?: Subscription;

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['incident'];
    if (!change) {
      return;
    }
    // Live updates replace the incident object: only another incident resets the forms
    if (change.previousValue?.id !== this.incident.id) {
      this.regulatoryCase = null;
      this.closeForms();
    }
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.request = this.service.get(this.incident.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: r => (this.regulatoryCase = r.data ?? null), error: () => {} });
  }

  get active(): boolean {
    return !!this.regulatoryCase && !this.regulatoryCase.withdrawnAtUtc;
  }

  // Offered on security incidents only; an existing case always shows
  get visible(): boolean {
    return !!this.regulatoryCase || this.incident.category === IncidentCategory.Security;
  }

  // The final report comes after the notification; the first two can be recorded in any order
  canRecord(step: RegulatoryStepDto): boolean {
    return !step.sentAtUtc && (step.step !== RegulatoryStep.FinalReport || !!this.stepState(RegulatoryStep.Notification)?.sentAtUtc);
  }

  get nextStep(): RegulatoryStepDto | undefined {
    return this.regulatoryCase?.steps.find(s => this.canRecord(s));
  }

  status(step: RegulatoryStepDto, now = Date.now()): { text: string; tone: string } {
    if (step.sentAtUtc) {
      return step.isLate ? { text: 'Sent late', tone: 'late' } : { text: 'Sent in time', tone: 'ok' };
    }
    const remaining = new Date(step.dueAtUtc).getTime() - now;
    if (remaining <= 0) {
      return { text: `Overdue by ${formatDuration(remaining)}`, tone: 'late' };
    }
    return { text: `${formatDuration(remaining)} left`, tone: remaining < 12 * 3_600_000 ? 'warn' : 'neutral' };
  }

  openDeclaration(): void {
    this.closeForms();
    this.isDeclaring = true;
  }

  closeForms(): void {
    this.isDeclaring = this.isWithdrawing = false;
    this.reason = this.awareAt = this.reference = this.sentAt = this.errorMessage = '';
  }

  declare(): void {
    this.save(this.service.declare(this.incident.id, this.reason, toUtc(this.awareAt)));
  }

  record(step: RegulatoryStep): void {
    this.save(this.service.recordStep(this.incident.id, step, this.reference.trim() || null, toUtc(this.sentAt)));
  }

  withdraw(): void {
    this.save(this.service.withdraw(this.incident.id, this.reason));
  }

  private stepState(step: RegulatoryStep): RegulatoryStepDto | undefined {
    return this.regulatoryCase?.steps.find(s => s.step === step);
  }

  private save(call: Observable<ApiResponse<RegulatoryCaseDto>>): void {
    if (this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.errorMessage = '';
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSaving = false;
        this.regulatoryCase = response.data ?? this.regulatoryCase;
        this.closeForms();
        this.changed.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving = false;
        this.errorMessage = parseApiError(err, 'This could not be saved.').message;
      }
    });
  }
}

// A datetime-local value is in the user's time zone; empty means "now", decided by the API
function toUtc(local: string): string | null {
  return local ? new Date(local).toISOString() : null;
}
