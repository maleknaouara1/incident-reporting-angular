import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { KnowledgeService } from '../../../core/services/knowledge.service';
import { AuthService } from '../../../core/services/auth.service';
import { parseApiError } from '../../../core/http/api-error';
import { KnowledgeArticleDto, KnowledgeVisibility, VISIBILITY_LABELS } from '../../../core/models/knowledge.model';
import { CATEGORY_LABELS, IncidentCategory, toOptions } from '../../../core/models/incident.model';

// Reads an article; staff can also create, edit and delete
@Component({
  selector: 'app-knowledge-article',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './knowledge-article.component.html',
  styleUrl: './knowledge-article.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class KnowledgeArticleComponent implements OnInit {
  private knowledgeService = inject(KnowledgeService);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  readonly isStaff = this.authService.isStaff();
  readonly categoryOptions = toOptions(CATEGORY_LABELS);
  readonly visibilityOptions = toOptions(VISIBILITY_LABELS);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    content: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(20000)]],
    category: [null as IncidentCategory | null],
    visibility: [KnowledgeVisibility.Internal]
  });

  article: KnowledgeArticleDto | null = null;
  isNew = false;
  isEditing = false;
  isLoading = false;
  isSaving = false;
  errorMessage = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.isNew = !id || id === 'new';
    this.isEditing = this.isNew;
    if (!this.isNew && id) {
      this.load(id);
    }
  }

  private load(id: string): void {
    this.isLoading = true;
    this.knowledgeService.getArticle(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.article = response.data ?? null;
        },
        error: (err: HttpErrorResponse) => {
          this.isLoading = false;
          this.errorMessage = err.status === 404 ? 'Article not found.' : 'The article could not be loaded.';
        }
      });
  }

  edit(): void {
    if (!this.article) return;
    this.form.setValue({
      title: this.article.title,
      content: this.article.content,
      category: this.article.category,
      visibility: this.article.visibility
    });
    this.isEditing = true;
  }

  cancel(): void {
    if (this.isNew) {
      this.router.navigate(['/knowledge']);
    } else {
      this.isEditing = false;
      this.errorMessage = '';
    }
  }

  save(): void {
    if (this.form.invalid || this.isSaving) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request = {
      title: value.title.trim(),
      content: value.content.trim(),
      category: value.category === null ? null : Number(value.category) as IncidentCategory,
      visibility: Number(value.visibility) as KnowledgeVisibility
    };

    this.isSaving = true;
    this.errorMessage = '';
    const call = this.isNew || !this.article
      ? this.knowledgeService.createArticle(request)
      : this.knowledgeService.updateArticle(this.article.id, request);

    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSaving = false;
        if (response.data) {
          this.article = response.data;
          this.isEditing = false;
          if (this.isNew) {
            this.isNew = false;
            this.router.navigate(['/knowledge', response.data.id], { replaceUrl: true });
          }
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving = false;
        this.errorMessage = parseApiError(err, 'The article could not be saved.').message;
      }
    });
  }

  remove(): void {
    if (!this.article || !confirm(`Delete "${this.article.title}"? It will no longer be suggested.`)) {
      return;
    }
    this.knowledgeService.deleteArticle(this.article.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.router.navigate(['/knowledge']),
        error: () => (this.errorMessage = 'The article could not be deleted.')
      });
  }

  categoryLabel(category: IncidentCategory | null): string {
    return category ? CATEGORY_LABELS[category] : 'General';
  }

  visibilityLabel(visibility: KnowledgeVisibility): string {
    return VISIBILITY_LABELS[visibility];
  }
}
