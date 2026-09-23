import { Component, booleanAttribute, input, output } from '@angular/core';
import { LucideCircleAlert, LucideCircleCheck, LucideX } from '@lucide/angular';

/** Inline success/error banner. Projected content renders after the message (e.g. a Retry button). */
@Component({
  selector: 'app-alert',
  imports: [LucideCircleAlert, LucideCircleCheck, LucideX],
  template: `
    <div
      class="flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm"
      [class]="
        type() === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      "
      [attr.role]="type() === 'error' ? 'alert' : 'status'"
    >
      @if (type() === 'error') {
        <svg lucideCircleAlert [size]="18" class="shrink-0"></svg>
      } @else {
        <svg lucideCircleCheck [size]="18" class="shrink-0"></svg>
      }
      <span class="flex-1">{{ message() }}</span>
      <ng-content />
      @if (dismissible()) {
        <button type="button" class="rounded p-0.5 hover:bg-black/5" aria-label="Dismiss" (click)="dismiss.emit()">
          <svg lucideX [size]="16"></svg>
        </button>
      }
    </div>
  `,
})
export class Alert {
  readonly message = input.required<string>();
  readonly type = input<'error' | 'success'>('error');
  readonly dismissible = input(false, { transform: booleanAttribute });
  readonly dismiss = output();
}
