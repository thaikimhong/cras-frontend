import { Component, computed, input } from '@angular/core';
import { TimeSlotStatus } from '../../models';

const STYLES: Record<TimeSlotStatus, { label: string; classes: string }> = {
  available: { label: 'Available', classes: 'bg-emerald-50 text-emerald-700' },
  booked: { label: 'Booked', classes: 'bg-blue-50 text-blue-700' },
  completed: { label: 'Completed', classes: 'bg-teal-50 text-teal-700' },
  blocked: { label: 'Blocked', classes: 'bg-red-50 text-red-600' },
  cancelled: { label: 'Cancelled', classes: 'bg-slate-100 text-slate-600' },
};

@Component({
  selector: 'app-slot-status-badge',
  template: `
    <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap" [class]="style().classes">
      <span class="size-1.5 rounded-full bg-current opacity-70"></span>{{ style().label }}
    </span>
  `,
})
export class SlotStatusBadge {
  readonly status = input.required<TimeSlotStatus>();
  protected readonly style = computed(() => STYLES[this.status()]);
}
