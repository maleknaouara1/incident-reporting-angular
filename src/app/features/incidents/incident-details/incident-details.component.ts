import { Component, OnInit, inject, DestroyRef, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IncidentService } from '../../../core/services/incident.service';
import {
  IncidentDto,
  IncidentHistoryDto,
  IncidentPriority,
  IncidentStatus,
  IncidentCategory,
  IncidentHistoryAction,
  PRIORITY_LABELS,
  STATUS_LABELS,
  CATEGORY_LABELS,
  IncidentSource
} from '../../../core/models/incident.model';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService, UserRole } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { UserDirectoryEntry } from '../../../core/models/user.model';
import { IncidentActionsComponent } from './incident-actions/incident-actions.component';
import { IncidentKnowledgeComponent } from './incident-knowledge/incident-knowledge.component';
import { SlaBadgeComponent } from '../../../shared/sla/sla-badge.component';
import { IncidentMajorComponent } from './incident-major/incident-major.component';
import { IncidentCopilotComponent } from './incident-copilot/incident-copilot.component';
import { FORMER_USER_ID, SYSTEM_USER_ID } from '../../../core/models/insights.model';
import { auditTime, filter } from 'rxjs/operators';
import { LiveUpdatesService } from '../../../core/services/live-updates.service';
import { IncidentRegulatoryComponent } from './incident-regulatory/incident-regulatory.component';

@Component({
    selector: 'app-incident-details',
    imports: [CommonModule, RouterLink, IncidentActionsComponent, IncidentKnowledgeComponent, SlaBadgeComponent, IncidentMajorComponent, IncidentCopilotComponent, IncidentRegulatoryComponent],
    templateUrl: './incident-details.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './incident-details.component.scss'
})
export class IncidentDetailsComponent implements OnInit {
  readonly IncidentSource = IncidentSource;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private incidentService = inject(IncidentService);
  private destroyRef = inject(DestroyRef);

  private authService = inject(AuthService);
  private userService = inject(UserService);
  private live = inject(LiveUpdatesService);

  // Workflow actions and the audit timeline API are restricted to Admin/Engineer
  readonly isStaff = this.authService.isStaff();
  readonly canViewTimeline = this.isStaff;
  private readonly currentUserId = this.authService.getUserId();

  // Staff load the user directory; Reporters see "You" or a short id
  private userNames = new Map<string, string>();
  assignees: UserDirectoryEntry[] = [];

  incident: IncidentDto | null = null;
  timeline: IncidentHistoryDto[] = [];

  isLoadingIncident: boolean = false;
  isLoadingTimeline: boolean = false;

  pageErrorMessage: string = '';
  timelineErrorMessage: string = '';
  isNotFound: boolean = false;

  incidentId: string | null = null;

  readonly actionLabels: Record<IncidentHistoryAction, string> = {
    [IncidentHistoryAction.Created]: 'Incident Created',
    [IncidentHistoryAction.AiAnalysisGenerated]: 'AI Analysis Completed',
    [IncidentHistoryAction.Assigned]: 'Incident Assigned',
    [IncidentHistoryAction.StatusChanged]: 'Status Updated',
    [IncidentHistoryAction.CommentAdded]: 'Comment Logged',
    [IncidentHistoryAction.AttachmentAdded]: 'Attachment Added',
    [IncidentHistoryAction.ClassificationChanged]: 'Classification Corrected',
    [IncidentHistoryAction.DuplicateReported]: 'Reported Again',
    [IncidentHistoryAction.SlaBreached]: 'SLA Target Missed',
    [IncidentHistoryAction.AutomationNote]: 'Automation',
    [IncidentHistoryAction.MajorIncidentDetected]: 'Major Incident Detected',
    [IncidentHistoryAction.LinkedToMajorIncident]: 'Grouped',
    [IncidentHistoryAction.DetachedFromMajorIncident]: 'Detached From Major Incident',
    [IncidentHistoryAction.ResolvedWithMajorIncident]: 'Resolved With Major Incident',
    [IncidentHistoryAction.RegulatoryStep]: 'NIS2',
    [IncidentHistoryAction.PersonalDataMasked]: 'Personal Data Masked'
  };

  ngOnInit(): void {
    if (this.isStaff) {
      this.loadUsers();
    }
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        this.incidentId = params.get('id');
        this.validateAndLoad();
      });

    this.live.incidentChanged$
      .pipe(filter(change => change.id === this.incident?.id), auditTime(500), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refresh());
  }

  // Someone else changed this incident: update it in place, keeping what is being typed
  private refresh(): void {
    const id = this.incident?.id;
    if (!id) {
      return;
    }
    this.incidentService.getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.data && response.data.id === this.incidentId) {
            this.incident = response.data;
          }
        },
        error: () => {}
      });
    if (this.canViewTimeline) {
      this.loadTimeline(id, true);
    }
  }

  validateAndLoad(): void {
    if (!this.incidentId) {
      this.pageErrorMessage = 'No incident ID provided in the route.';
      this.isNotFound = true;
      return;
    }

    // Validate Guid format
    const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!guidRegex.test(this.incidentId)) {
      this.pageErrorMessage = 'Invalid incident identifier format. Must be a valid GUID.';
      this.isNotFound = true;
      return;
    }

    this.isNotFound = false;
    this.loadIncident(this.incidentId);
    if (this.canViewTimeline) {
      this.loadTimeline(this.incidentId);
    }
  }

  loadIncident(id: string): void {
    this.isLoadingIncident = true;
    this.pageErrorMessage = '';

    this.incidentService.getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoadingIncident = false;
          if (response.success && response.data) {
            this.incident = response.data;
          } else {
            this.pageErrorMessage = response.message || 'Failed to retrieve incident details.';
            if (response.message?.toLowerCase().includes('not found') || response.errors?.some(e => e.toLowerCase().includes('not exist'))) {
              this.isNotFound = true;
            }
          }
        },
        error: (err: HttpErrorResponse) => {
          this.isLoadingIncident = false;
          if (err.status === 404) {
            this.isNotFound = true;
            this.pageErrorMessage = 'Incident not found.';
          } else if (err.status === 0) {
            this.pageErrorMessage = 'Could not connect to the backend server. Please verify the API is running.';
          } else if (err.status === 403) {
            this.pageErrorMessage = 'You do not have permission to view incident details.';
          } else {
            this.pageErrorMessage = err.error?.message || 'An unexpected error occurred while loading the incident.';
          }
        }
      });
  }

  loadTimeline(id: string, quiet = false): void {
    this.isLoadingTimeline = !quiet;
    this.timelineErrorMessage = '';

    this.incidentService.getTimeline(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoadingTimeline = false;
          if (response.success && response.data) {
            // Sort chronologically (latest first, or earliest first). Let's sort latest first.
            this.timeline = response.data.sort(
              (a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime()
            );
          } else {
            this.timelineErrorMessage = response.message || 'Failed to load activities.';
          }
        },
        error: (err: HttpErrorResponse) => {
          this.isLoadingTimeline = false;
          if (err.status === 0) {
            this.timelineErrorMessage = 'Could not connect to timeline service.';
          } else if (err.status === 403) {
            this.timelineErrorMessage = 'Access denied to activity timeline.';
          } else {
            this.timelineErrorMessage = err.error?.message || 'Failed to load activity log.';
          }
        }
      });
  }

  private loadUsers(): void {
    this.userService.getDirectory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const users = response.data ?? [];
          this.userNames = new Map(users.map(u => [u.id, u.fullName]));
          this.assignees = users.filter(u => u.isActive && u.role !== UserRole.Reporter);
        },
        // Names are a nice-to-have; fall back to ids if the directory can't be loaded
        error: () => {}
      });
  }

  onIncidentChange(updated: IncidentDto): void {
    this.incident = updated;
    if (this.canViewTimeline) {
      this.loadTimeline(updated.id);
    }
  }

  userLabel(userId: string | null): string {
    if (!userId) {
      return '';
    }
    if (userId === SYSTEM_USER_ID) {
      return 'System (detected automatically)';
    }
    if (userId === FORMER_USER_ID) {
      return 'Former user';
    }
    const name = this.userNames.get(userId);
    const you = userId === this.currentUserId;
    if (name) {
      return you ? `${name} (you)` : name;
    }
    return you ? 'You' : `User #${userId.substring(0, 8)}`;
  }

  retry(): void {
    if (this.incidentId) {
      this.validateAndLoad();
    }
  }

  retryTimeline(): void {
    if (this.incidentId) {
      this.loadTimeline(this.incidentId);
    }
  }

  getPriorityLabel(priority: IncidentPriority): string {
    return PRIORITY_LABELS[priority] || 'Unknown';
  }

  getStatusLabel(status: IncidentStatus): string {
    return STATUS_LABELS[status] || 'Unknown';
  }

  getCategoryLabel(category: IncidentCategory): string {
    return CATEGORY_LABELS[category] || 'Unknown';
  }

  getActionLabel(action: IncidentHistoryAction): string {
    return this.actionLabels[action] || 'Activity Logged';
  }

  // The API stores raw ids and enum names in history rows ("User 3fa8…", "InProgress");
  // rebuild the text for the actions we know so it reads like the rest of the page.
  historyDescription(item: IncidentHistoryDto): string | null {
    switch (item.action) {
      case IncidentHistoryAction.Created:
        return `Reported by ${this.userLabel(this.incident?.createdByUserId ?? item.changedByUserId)}`;
      case IncidentHistoryAction.CommentAdded:
        return item.changedByUserId ? `By ${this.userLabel(item.changedByUserId)}` : null;
      case IncidentHistoryAction.Assigned:
        // No author means the system chose: its description explains who and why
        return item.changedByUserId ? `By ${this.userLabel(item.changedByUserId)}` : item.description;
      case IncidentHistoryAction.StatusChanged:
        // The Was/Now tags already say it all
        return item.changedByUserId ? `By ${this.userLabel(item.changedByUserId)}` : null;
      case IncidentHistoryAction.ClassificationChanged:
        return item.changedByUserId ? `By ${this.userLabel(item.changedByUserId)}` : item.description;
      case IncidentHistoryAction.DuplicateReported:
        return item.newValue ? `Reported again by ${this.userLabel(item.newValue)}, added as a comment` : item.description;
      default:
        return item.description;
    }
  }

  historyValue(item: IncidentHistoryDto, value: string | null): string {
    if (!value) {
      return '';
    }
    switch (item.action) {
      case IncidentHistoryAction.Assigned:
        return this.userLabel(value);
      case IncidentHistoryAction.StatusChanged: {
        const status = IncidentStatus[value as keyof typeof IncidentStatus];
        return status ? STATUS_LABELS[status] : value;
      }
      case IncidentHistoryAction.LinkedToMajorIncident:
      case IncidentHistoryAction.DetachedFromMajorIncident:
        // Ids of incidents: the description already names them
        return '';
      case IncidentHistoryAction.SlaBreached:
        // The description already says which target was missed
        return value === 'response' ? 'Response target' : value === 'resolution' ? 'Resolution target' : value;
      case IncidentHistoryAction.ClassificationChanged: {
        // "Network/High" -> "Network · High"
        const [category, priority] = value.split('/');
        return [category, priority].filter(Boolean).join(' · ');
      }
      default:
        return value;
    }
  }

  getSeverityClass(priority: IncidentPriority): string {
    switch (priority) {
      case IncidentPriority.Low: return 'severity-low';
      case IncidentPriority.Medium: return 'severity-medium';
      case IncidentPriority.High: return 'severity-high';
      case IncidentPriority.Critical: return 'severity-critical';
      default: return 'severity-unknown';
    }
  }

  getStatusClass(status: IncidentStatus): string {
    switch (status) {
      case IncidentStatus.New: return 'status-new';
      case IncidentStatus.Assigned: return 'status-assigned';
      case IncidentStatus.InProgress: return 'status-inprogress';
      case IncidentStatus.Resolved: return 'status-resolved';
      case IncidentStatus.Closed: return 'status-closed';
      default: return 'status-unknown';
    }
  }

  getActionClass(action: IncidentHistoryAction): string {
    switch (action) {
      case IncidentHistoryAction.Created: return 'action-created';
      case IncidentHistoryAction.AiAnalysisGenerated: return 'action-ai';
      case IncidentHistoryAction.Assigned: return 'action-assigned';
      case IncidentHistoryAction.StatusChanged: return 'action-status';
      case IncidentHistoryAction.CommentAdded: return 'action-comment';
      case IncidentHistoryAction.ClassificationChanged: return 'action-status';
      case IncidentHistoryAction.DuplicateReported: return 'action-comment';
      case IncidentHistoryAction.SlaBreached: return 'action-sla';
      case IncidentHistoryAction.AutomationNote: return 'action-ai';
      case IncidentHistoryAction.MajorIncidentDetected: return 'action-sla';
      case IncidentHistoryAction.LinkedToMajorIncident: return 'action-assigned';
      case IncidentHistoryAction.DetachedFromMajorIncident: return 'action-assigned';
      case IncidentHistoryAction.ResolvedWithMajorIncident: return 'action-created';
      case IncidentHistoryAction.RegulatoryStep: return 'action-sla';
      default: return 'action-generic';
    }
  }
}
