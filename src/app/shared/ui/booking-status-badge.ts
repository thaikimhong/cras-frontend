import { Component, computed, input } from '@angular/core';
import { BookingStatus } from '../../models';

const STYLES: Record<BookingStatus, { label: string; classes: string }> = {
  pending_payment: { label: 'Pending Payment', classes: 'bg-amber-50 text-amber-700' },
  confirmed: { label: 'Confirmed', classes: 'bg-orange-50 text-orange-700' },
  arrived: { label: 'Arrived', classes: 'bg-blue-50 text-blue-700' },
  completed: { label: 'Completed', classes: 'bg-emerald-50 text-emerald-700' },
  no_show: { label: 'No-Show', classes: 'bg-red-50 text-red-600' },
  cancelled: { label: 'Cancelled', classes: 'bg-slate-100 text-slate-600' },
};

@Component({
  selector: 'app-booking-status-badge',
  template: `
    <span class="inline-flex rounded-md px-2 py-0.5 text-xs font-medium" [class]="style().classes">
      {{ style().label }}
    </span>
  `,
})
export class BookingStatusBadge {
  readonly status = input.required<BookingStatus>();
  protected readonly style = computed(() => STYLES[this.status()]);
}
