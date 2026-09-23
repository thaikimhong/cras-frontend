import { Component, computed, input, output } from '@angular/core';

/** Footer with "Showing a–b of n", rows-per-page and page buttons. Works for client- or server-side paging. */
@Component({
  selector: 'app-pagination',
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
      <span>
        Showing <strong>{{ rangeStart() }}–{{ rangeEnd() }}</strong> of <strong>{{ total() }}</strong> {{ noun() }}
      </span>
      <div class="flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-2">
          Rows per page:
          <select
            class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm"
            [value]="pageSize()"
            (change)="pageSizeChange.emit(+$any($event.target).value)"
          >
            @for (size of sizes; track size) {
              <option [value]="size">{{ size }}</option>
            }
          </select>
        </label>
        <div class="flex items-center gap-1">
          <button
            type="button"
            class="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
            [disabled]="page() <= 1"
            (click)="pageChange.emit(page() - 1)"
          >
            &lt; Previous
          </button>
          @for (p of pages(); track p) {
            <button
              type="button"
              class="size-8 rounded-lg text-sm font-medium"
              [class]="p === page() ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'"
              [attr.aria-current]="p === page() ? 'page' : null"
              (click)="pageChange.emit(p)"
            >
              {{ p }}
            </button>
          }
          <button
            type="button"
            class="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
            [disabled]="page() >= pageCount()"
            (click)="pageChange.emit(page() + 1)"
          >
            Next &gt;
          </button>
        </div>
      </div>
    </div>
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly noun = input('items');
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly sizes = [10, 25, 50];
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly pages = computed(() => Array.from({ length: this.pageCount() }, (_, i) => i + 1));
  protected readonly rangeStart = computed(() => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1));
  protected readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
}
