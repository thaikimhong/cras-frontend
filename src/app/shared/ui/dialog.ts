import { Component, input, output } from '@angular/core';
import { LucideX } from '@lucide/angular';

/**
 * Centered modal. Header content goes in `[dialogHeader]`, footer buttons in
 * `[dialogFooter]`, everything else is the body. Closes on backdrop click / Esc.
 */
@Component({
  selector: 'app-dialog',
  imports: [LucideX],
  host: { '(document:keydown.escape)': 'close.emit()' },
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" (click)="close.emit()">
      <div
        class="flex max-h-[90vh] w-full flex-col rounded-2xl bg-white shadow-xl"
        [style.max-width.px]="width()"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="label()"
        (click)="$event.stopPropagation()"
      >
        <div class="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
          <div class="min-w-0"><ng-content select="[dialogHeader]" /></div>
          <button
            type="button"
            class="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
            (click)="close.emit()"
          >
            <svg lucideX [size]="18"></svg>
          </button>
        </div>
        <div class="overflow-y-auto p-5"><ng-content /></div>
        <div class="flex justify-end gap-2 border-t border-slate-100 p-4"><ng-content select="[dialogFooter]" /></div>
      </div>
    </div>
  `,
})
export class Dialog {
  readonly label = input.required<string>();
  readonly width = input(520);
  readonly close = output();
}
