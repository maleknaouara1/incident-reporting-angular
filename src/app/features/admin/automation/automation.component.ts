import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AutomationService } from '../../../core/services/automation.service';
import { AutomationStatusDto } from '../../../core/models/automation.model';

// Is the n8n automation configured, and are events getting through?
@Component({
  selector: 'app-automation',
  imports: [DatePipe, RouterLink],
  templateUrl: './automation.component.html',
  styleUrl: './automation.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AutomationComponent implements OnInit {
  private automationService = inject(AutomationService);
  private destroyRef = inject(DestroyRef);

  status: AutomationStatusDto | null = null;
  isLoading = false;
  errorMessage = '';
  message = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.automationService.getStatus()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.status = response.data ?? null;
        },
        error: () => {
          this.isLoading = false;
          this.errorMessage = 'The automation status could not be loaded.';
        }
      });
  }

  sendTest(): void {
    this.message = '';
    this.automationService.sendTest()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.message = `${response.message} It should reach your channels within a few seconds.`;
          setTimeout(() => this.load(), 6000);
          this.load();
        },
        error: (err) => (this.message = err.error?.message || 'The test event could not be queued.')
      });
  }

  retry(eventId: string): void {
    this.automationService.retry(eventId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.message = response.message;
          this.load();
        },
        error: () => (this.message = 'The event could not be retried.')
      });
  }

  get ready(): boolean {
    const s = this.status;
    return !!s && s.enabled && s.webhookConfigured && s.signingConfigured;
  }
}
