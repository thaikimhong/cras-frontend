import { Component, input } from '@angular/core';

/** Active / Inactive pill for users and doctors (`isActive`). */
@Component({
  selector: 'app-status-badge',
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
      [class]="active() ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'"
    >
      <span class="size-1.5 rounded-full" [class]="active() ? 'bg-emerald-500' : 'bg-slate-400'"></span>
      {{ active() ? 'Active' : 'Inactive' }}
    </span>
  `,
})
export class StatusBadge {
  readonly active = input.required<boolean>();
}
