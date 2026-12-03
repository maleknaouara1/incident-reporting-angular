import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { KnowledgeResultDto, KnowledgeSourceType } from '../../core/models/knowledge.model';
import { CATEGORY_LABELS, STATUS_LABELS } from '../../core/models/incident.model';

// Past incidents and articles found by the knowledge base, each with a link and its match score
@Component({
  selector: 'app-knowledge-results',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './knowledge-results.component.html',
  styleUrl: './knowledge-results.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class KnowledgeResultsComponent {
  @Input({ required: true }) results: KnowledgeResultDto[] = [];
  // Numbered like the citations of a suggestion: [1], [2]...
  @Input() numbered = false;

  readonly KnowledgeSourceType = KnowledgeSourceType;

  link(result: KnowledgeResultDto): string[] {
    return result.sourceType === KnowledgeSourceType.Article
      ? ['/knowledge', result.sourceId]
      : ['/incidents', result.sourceId];
  }

  meta(result: KnowledgeResultDto): string {
    if (result.sourceType === KnowledgeSourceType.Article) {
      return 'Article';
    }
    const parts = ['Incident'];
    if (result.status) parts.push(STATUS_LABELS[result.status]);
    if (result.category) parts.push(CATEGORY_LABELS[result.category]);
    return parts.join(' · ');
  }
}
