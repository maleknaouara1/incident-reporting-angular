import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { IncidentDto } from '../../core/models/incident.model';
import { slaView } from './sla';

@Component({
  selector: 'app-sla-badge',
  template: `
    @if (view; as v) {
      <span class="sla" [class]="'sla sla-' + v.tone" [title]="v.title">⏱ {{ v.label }}</span>
    }
  `,
  styles: [`
    .sla { display: inline-block; font-size: 0.72rem; font-weight: 600; padding: 0.15rem 0.5rem; border-radius: 999px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .sla-ok { background: #ecfdf5; color: #047857; }
    .sla-met { background: #f1f5f9; color: #475569; }
    .sla-warn { background: #fffbeb; color: #b45309; }
    .sla-breach { background: #fef2f2; color: #b91c1c; }
    .sla-late { background: #fef2f2; color: #991b1b; opacity: 0.8; }
  `],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class SlaBadgeComponent {
  @Input({ required: true }) incident!: IncidentDto;

  get view() {
    return slaView(this.incident);
  }
}
