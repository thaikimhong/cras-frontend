import { Component, computed, input, signal } from '@angular/core';
import { TrendPoint } from '../../models';

/** Chart mark color: teal-600 — passes the dataviz palette checks (chroma, contrast) in light and dark. */
const BAR_COLOR = '#0d9488';
const MAX_X_LABELS = 12;

/** Rounds the axis max up to 1/2/5 × 10ⁿ so gridlines land on friendly numbers. */
function niceMax(value: number): number {
  if (value <= 0) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) {
    if (step * magnitude >= value) return step * magnitude;
  }
  return 10 * magnitude;
}

/**
 * Single-series bar chart for GET /reports/appointments/trend. No legend (the
 * card title names the series); only the peak bar is labelled directly; every
 * bar has a hover/focus tooltip.
 */
@Component({
  selector: 'app-trend-chart',
  template: `
    @if (points().length === 0) {
      <p class="py-12 text-center text-sm text-slate-500">No appointments in this period.</p>
    } @else {
      <div class="flex gap-2" role="img" [attr.aria-label]="summary()">
        <!-- Y axis -->
        <div class="relative h-56 w-8 shrink-0 text-right text-[11px] text-slate-400" aria-hidden="true">
          @for (tick of ticks(); track tick) {
            <span class="absolute right-0 -translate-y-1/2" [style.bottom.%]="(tick / axisMax()) * 100">{{ tick }}</span>
          }
        </div>

        <div class="min-w-0 flex-1">
          <!-- Plot -->
          <div class="relative h-56">
            @for (tick of ticks(); track tick) {
              <div class="absolute inset-x-0 border-t border-slate-100" [style.bottom.%]="(tick / axisMax()) * 100"></div>
            }
            <div class="absolute inset-0 flex items-end gap-[2px]">
              @for (p of points(); track p.period; let i = $index) {
                <div
                  class="group relative flex h-full flex-1 items-end justify-center outline-none"
                  tabindex="0"
                  [attr.aria-label]="p.period + ': ' + p.appointments + ' appointments'"
                  (mouseenter)="hovered.set(i)"
                  (mouseleave)="hovered.set(null)"
                  (focus)="hovered.set(i)"
                  (blur)="hovered.set(null)"
                >
                  <div
                    class="w-full max-w-10 rounded-t transition-opacity"
                    [style.height.%]="(p.appointments / axisMax()) * 100"
                    [style.min-height.px]="p.appointments > 0 ? 2 : 0"
                    [style.background-color]="barColor"
                    [style.opacity]="hovered() === null || hovered() === i ? 1 : 0.45"
                  ></div>
                  @if (i === peakIndex() && hovered() === null) {
                    <span
                      class="absolute text-[11px] font-semibold text-slate-700"
                      [style.bottom]="'calc(' + (p.appointments / axisMax()) * 100 + '% + 4px)'"
                    >
                      {{ p.appointments }}
                    </span>
                  }
                  @if (hovered() === i) {
                    <div
                      class="pointer-events-none absolute z-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
                      [style.bottom]="'calc(' + (p.appointments / axisMax()) * 100 + '% + 8px)'"
                    >
                      <p class="text-slate-500">{{ p.period }}</p>
                      <p class="font-semibold text-slate-900">{{ p.appointments }} appointment{{ p.appointments === 1 ? '' : 's' }}</p>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
          <!-- X axis -->
          <div class="mt-1.5 flex gap-[2px] border-t border-slate-200 pt-1.5 text-[11px] text-slate-400" aria-hidden="true">
            @for (p of points(); track p.period; let i = $index) {
              <span class="flex-1 truncate text-center">{{ i % labelEvery() === 0 ? p.period : '' }}</span>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class TrendChart {
  readonly points = input.required<TrendPoint[]>();

  protected readonly barColor = BAR_COLOR;
  protected readonly hovered = signal<number | null>(null);

  protected readonly axisMax = computed(() => niceMax(Math.max(0, ...this.points().map((p) => p.appointments))));
  protected readonly ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(this.axisMax() * f)).filter((t, i, a) => a.indexOf(t) === i));
  protected readonly peakIndex = computed(() => {
    const values = this.points().map((p) => p.appointments);
    return values.indexOf(Math.max(...values));
  });
  protected readonly labelEvery = computed(() => Math.max(1, Math.ceil(this.points().length / MAX_X_LABELS)));
  protected readonly summary = computed(() => {
    const pts = this.points();
    const total = pts.reduce((s, p) => s + p.appointments, 0);
    return `Appointments over ${pts.length} periods, ${total} in total; peak ${pts[this.peakIndex()]?.appointments ?? 0} in ${pts[this.peakIndex()]?.period ?? ''}.`;
  });
}
