import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DailyCountDto } from '../../../core/models/insights.model';

interface Point { x: number; y: number; }

// Reported vs resolved per day: two lines on one axis, crosshair tooltip, and a table view
// (the resolved color is under 3:1 contrast, so values are always readable as text too)
@Component({
  selector: 'app-daily-chart',
  imports: [DatePipe],
  templateUrl: './daily-chart.component.html',
  styleUrl: './daily-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class DailyChartComponent implements OnChanges {
  @Input({ required: true }) daily: DailyCountDto[] = [];

  readonly width = 720;
  readonly height = 220;
  readonly pad = { top: 12, right: 12, bottom: 24, left: 32 };

  showTable = false;
  hover: number | null = null;
  maxY = 1;
  ticks: number[] = [];
  created: Point[] = [];
  resolved: Point[] = [];

  ngOnChanges(): void {
    const peak = Math.max(1, ...this.daily.map(d => Math.max(d.created, d.resolved)));
    const step = peak <= 5 ? 1 : Math.ceil(peak / 4);
    this.maxY = Math.ceil(peak / step) * step;
    this.ticks = Array.from({ length: Math.floor(this.maxY / step) + 1 }, (_, i) => i * step);
    this.created = this.daily.map((d, i) => ({ x: this.x(i), y: this.y(d.created) }));
    this.resolved = this.daily.map((d, i) => ({ x: this.x(i), y: this.y(d.resolved) }));
  }

  x(index: number): number {
    const span = this.width - this.pad.left - this.pad.right;
    return this.pad.left + (this.daily.length <= 1 ? span / 2 : (index * span) / (this.daily.length - 1));
  }

  y(value: number): number {
    const span = this.height - this.pad.top - this.pad.bottom;
    return this.pad.top + span - (value / this.maxY) * span;
  }

  path(points: Point[]): string {
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }

  // Every ~7th day gets a date under the axis
  get labelEvery(): number {
    return Math.max(1, Math.ceil(this.daily.length / 6));
  }

  onMove(event: MouseEvent, svg: Element): void {
    const box = svg.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * this.width;
    let best = 0;
    for (let i = 1; i < this.daily.length; i++) {
      if (Math.abs(this.x(i) - px) < Math.abs(this.x(best) - px)) best = i;
    }
    this.hover = this.daily.length ? best : null;
  }

  get tooltipLeft(): string {
    return this.hover === null ? '0' : `${(this.x(this.hover) / this.width) * 100}%`;
  }
}
