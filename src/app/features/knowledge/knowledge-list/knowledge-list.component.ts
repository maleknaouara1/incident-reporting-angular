import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { KnowledgeService } from '../../../core/services/knowledge.service';
import { AuthService, UserRole } from '../../../core/services/auth.service';
import { KnowledgeArticleDto, KnowledgeResultDto, KnowledgeVisibility, VISIBILITY_LABELS } from '../../../core/models/knowledge.model';
import { CATEGORY_LABELS, IncidentCategory } from '../../../core/models/incident.model';
import { KnowledgeResultsComponent } from '../../../shared/knowledge-results/knowledge-results.component';

// Articles written by the team, and a search over them and over solved incidents
@Component({
  selector: 'app-knowledge-list',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, KnowledgeResultsComponent],
  templateUrl: './knowledge-list.component.html',
  styleUrl: './knowledge-list.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class KnowledgeListComponent implements OnInit {
  private knowledgeService = inject(KnowledgeService);
  private authService = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  readonly isStaff = this.authService.isStaff();
  readonly isAdmin = this.authService.hasRole(UserRole.Admin);
  readonly search = new FormControl('', { nonNullable: true });
  readonly KnowledgeVisibility = KnowledgeVisibility;

  articles: KnowledgeArticleDto[] = [];
  results: KnowledgeResultDto[] | null = null;
  isLoading = false;
  isSearching = false;
  errorMessage = '';
  reindexMessage = '';

  ngOnInit(): void {
    this.loadArticles();

    this.search.valueChanges.pipe(
      map(value => value.trim()),
      debounceTime(400),
      distinctUntilChanged(),
      tap(query => (this.isSearching = query.length >= 3)),
      switchMap(query => query.length < 3
        ? of(null)
        : this.knowledgeService.search(query, 8).pipe(
            map(response => response.data ?? []),
            catchError(() => of([] as KnowledgeResultDto[])))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(results => {
      this.isSearching = false;
      this.results = results;
    });
  }

  loadArticles(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.knowledgeService.getArticles()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.articles = response.data ?? [];
        },
        error: () => {
          this.isLoading = false;
          this.errorMessage = 'The knowledge base could not be loaded.';
        }
      });
  }

  reindex(): void {
    this.reindexMessage = 'Indexing…';
    this.knowledgeService.reindex()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => (this.reindexMessage = response.message),
        error: () => (this.reindexMessage = 'Indexing failed.')
      });
  }

  categoryLabel(category: IncidentCategory | null): string {
    return category ? CATEGORY_LABELS[category] : 'General';
  }

  visibilityLabel(visibility: KnowledgeVisibility): string {
    return VISIBILITY_LABELS[visibility];
  }
}
