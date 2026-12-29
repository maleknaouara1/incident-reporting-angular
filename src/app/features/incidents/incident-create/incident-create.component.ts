import { Component, inject, DestroyRef, ChangeDetectionStrategy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IncidentService } from '../../../core/services/incident.service';
import { IncidentCategory, IncidentPriority, CreateIncidentRequest } from '../../../core/models/incident.model';

import { HttpErrorResponse } from '@angular/common/http';
import { parseApiError } from '../../../core/http/api-error';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { KnowledgeService } from '../../../core/services/knowledge.service';
import { KnowledgeResultDto } from '../../../core/models/knowledge.model';
import { KnowledgeResultsComponent } from '../../../shared/knowledge-results/knowledge-results.component';

@Component({
    selector: 'app-incident-create',
    imports: [ReactiveFormsModule, RouterLink, KnowledgeResultsComponent],
    templateUrl: './incident-create.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './incident-create.component.scss'
})
export class IncidentCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private incidentService = inject(IncidentService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private knowledgeService = inject(KnowledgeService);

  // Known fixes for what is being typed, shown before the report is sent
  suggestions: KnowledgeResultDto[] = [];
  private static readonly MinQueryLength = 12;

  incidentForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.maxLength(4000)]],
    // Empty: the AI triage decides
    category: [''],
    priority: ['']
  });

  isSubmitting: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  validationErrors: Record<string, string> = {};

  readonly categories = [
    { value: IncidentCategory.Infrastructure, label: 'Infrastructure' },
    { value: IncidentCategory.Network, label: 'Network' },
    { value: IncidentCategory.Security, label: 'Security' },
    { value: IncidentCategory.Application, label: 'Application' },
    { value: IncidentCategory.Database, label: 'Database' },
    { value: IncidentCategory.Access, label: 'Access' },
    { value: IncidentCategory.Other, label: 'Other' }
  ];

  readonly priorities = [
    { value: IncidentPriority.Low, label: 'Low' },
    { value: IncidentPriority.Medium, label: 'Medium' },
    { value: IncidentPriority.High, label: 'High' },
    { value: IncidentPriority.Critical, label: 'Critical' }
  ];

  ngOnInit(): void {
    this.incidentForm.valueChanges.pipe(
      map(value => `${value.title ?? ''}\n${value.description ?? ''}`.trim()),
      debounceTime(600),
      distinctUntilChanged(),
      switchMap(query => query.length < IncidentCreateComponent.MinQueryLength
        ? of([] as KnowledgeResultDto[])
        // Help is optional: a failed search simply shows nothing
        : this.knowledgeService.search(query, 3).pipe(
            map(response => response.data ?? []),
            catchError(() => of([] as KnowledgeResultDto[])))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(results => (this.suggestions = results));
  }

  onSubmit(): void {
    if (this.incidentForm.invalid || this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.validationErrors = {};

    const formVal = this.incidentForm.value;
    const requestBody: CreateIncidentRequest = {
      title: (formVal.title || '').trim(),
      description: (formVal.description || '').trim(),
      category: formVal.category ? Number(formVal.category) as IncidentCategory : null,
      priority: formVal.priority ? Number(formVal.priority) as IncidentPriority : null
    };

    this.incidentService.create(requestBody)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.successMessage = 'Incident created and analyzed successfully! Redirecting...';
            const createdId = response.data.id;
            setTimeout(() => {
              this.router.navigate(['/incidents', createdId]);
            }, 1500);
          } else {
            this.isSubmitting = false;
            this.errorMessage = response.message || 'Failed to file the incident ticket.';
          }
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting = false;
          if (err.status === 403) {
            this.errorMessage = 'You do not have permission to file incidents. Please sign in again or contact an administrator.';
          } else {
            const { message, fieldErrors } = parseApiError(err, 'An unexpected error occurred during incident creation.');
            this.errorMessage = message;
            this.validationErrors = fieldErrors;
          }
        }
      });
  }
}
