import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserService } from '../../../core/services/user.service';
import { AuthService, UserRole } from '../../../core/services/auth.service';
import { ApiResponse } from '../../../core/models/api-response.model';
import { UserSummaryDto } from '../../../core/models/user.model';
import { PrivacyService, RetentionReport, saveFile } from '../../../core/services/privacy.service';
import { CATEGORY_LABELS, IncidentCategory, toOptions } from '../../../core/models/incident.model';

@Component({
  selector: 'app-users',
  imports: [DatePipe, FormsModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class UsersComponent implements OnInit {
  private userService = inject(UserService);
  private privacyService = inject(PrivacyService);
  private destroyRef = inject(DestroyRef);

  readonly currentUserId = inject(AuthService).getUserId();
  readonly roles = [UserRole.Reporter, UserRole.Engineer, UserRole.Admin].map(value => ({ value, label: UserRole[value] }));
  readonly categories = toOptions(CATEGORY_LABELS);

  users: UserSummaryDto[] = [];
  isLoading = false;
  errorMessage = '';
  rowMessage: { userId: string; text: string; isError: boolean } | null = null;
  // Id of the row with a request in flight
  savingUserId: string | null = null;

  // Account being erased, and the email typed to confirm it
  erasing: UserSummaryDto | null = null;
  confirmEmail = '';
  retention: RetentionReport | null = null;
  previewMonths = 24;
  preview: RetentionReport | null = null;
  privacyError = '';

  ngOnInit(): void {
    this.load();
    this.privacyService.previewRetention()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: r => (this.retention = r.data ?? null), error: () => {} });
  }

  load(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.userService.getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          if (response.success && response.data) {
            this.users = [...response.data].sort((a, b) => a.fullName.localeCompare(b.fullName));
          } else {
            this.errorMessage = response.message || 'Failed to load users.';
          }
        },
        error: (err: HttpErrorResponse) => {
          this.isLoading = false;
          this.errorMessage = err.status === 0
            ? 'Could not connect to the backend server. Please verify the API is running.'
            : err.status === 403
              ? 'Only administrators can manage users.'
              : err.error?.message || 'Failed to load users.';
        }
      });
  }

  changeRole(user: UserSummaryDto, value: string): void {
    const role = Number(value) as UserRole;
    if (role !== user.role) {
      this.save(user, this.userService.changeRole(user.id, role), `Role changed to ${UserRole[role]}.`);
    }
  }

  toggleActive(user: UserSummaryDto): void {
    const isActive = !user.isActive;
    this.save(user, this.userService.setActive(user.id, isActive), isActive ? 'Account activated.' : 'Account deactivated.');
  }

  // Erased accounts keep a technical address and cannot be used again
  isErased(user: UserSummaryDto): boolean {
    return user.email.endsWith('@erased.invalid');
  }

  exportData(user: UserSummaryDto): void {
    this.rowMessage = null;
    this.privacyService.exportUser(user.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: file => saveFile(file, `personal-data-${user.id.substring(0, 8)}.json`),
      error: () => (this.rowMessage = { userId: user.id, text: 'Export failed.', isError: true })
    });
  }

  askErase(user: UserSummaryDto): void {
    this.erasing = user;
    this.confirmEmail = '';
    this.rowMessage = null;
    // The confirmation opens above the table, maybe out of sight
    setTimeout(() => document.getElementById('erase-title')?.scrollIntoView({ block: 'center' }));
  }

  get canErase(): boolean {
    return !!this.erasing && !this.savingUserId && this.confirmEmail.trim().toLowerCase() === this.erasing.email.toLowerCase();
  }

  erase(): void {
    const user = this.erasing;
    if (!user || !this.canErase) {
      return;
    }
    this.savingUserId = user.id;
    this.privacyService.erase(user.id, this.confirmEmail).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.savingUserId = null;
        this.erasing = null;
        const r = response.data;
        this.users = this.users.map(u => u.id === user.id
          ? { ...u, fullName: 'Former user', email: `erased-${u.id}@erased.invalid`, isActive: false, specialties: [] } : u);
        this.rowMessage = { userId: user.id, text: `Erased: ${r?.incidentsMasked ?? 0} incident(s) masked, ${r?.filesDeleted ?? 0} file(s) deleted.`, isError: false };
      },
      error: (err: HttpErrorResponse) => {
        this.savingUserId = null;
        this.erasing = null;
        this.rowMessage = { userId: user.id, text: err.error?.message || 'The account could not be erased.', isError: true };
      }
    });
  }

  runPreview(): void {
    this.preview = null;
    this.privacyError = '';
    this.privacyService.previewRetention(this.previewMonths).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => (this.preview = r.data ?? null),
      error: () => (this.privacyError = 'Enter a period between 1 and 240 months.')
    });
  }

  isEngineer(user: UserSummaryDto): boolean {
    return user.role === UserRole.Engineer;
  }

  hasSpecialty(user: UserSummaryDto, category: IncidentCategory): boolean {
    return (user.specialties ?? []).includes(category);
  }

  // Saves right away: email incidents of this category may now be routed to this Engineer
  toggleSpecialty(user: UserSummaryDto, category: IncidentCategory): void {
    const current = user.specialties ?? [];
    const next = current.includes(category) ? current.filter(c => c !== category) : [...current, category];
    const label = CATEGORY_LABELS[category];
    this.save(user, this.userService.setSpecialties(user.id, next),
      current.includes(category) ? `${label} removed.` : `${label} added.`);
  }

  roleLabel(role: UserRole): string {
    return UserRole[role] ?? 'Unknown';
  }

  private save(user: UserSummaryDto, request: Observable<ApiResponse<UserSummaryDto>>, success: string): void {
    this.savingUserId = user.id;
    this.rowMessage = null;
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.savingUserId = null;
        if (response.success && response.data) {
          const updated = response.data;
          this.users = this.users.map(u => (u.id === updated.id ? updated : u));
          this.rowMessage = { userId: user.id, text: success, isError: false };
        } else {
          this.rowMessage = { userId: user.id, text: response.message || 'Update failed.', isError: true };
        }
      },
      error: (err: HttpErrorResponse) => {
        this.savingUserId = null;
        // Rebuild the array so the role <select> snaps back to the saved value
        this.users = [...this.users];
        this.rowMessage = { userId: user.id, text: err.error?.message || 'Update failed.', isError: true };
      }
    });
  }
}
