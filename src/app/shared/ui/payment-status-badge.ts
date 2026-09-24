import { Component, computed, input } from '@angular/core';
import { PaymentStatus } from '../../models';

const STYLES: Record<PaymentStatus | 'none', { label: string; classes: string }> = {
  paid: { label: 'Paid', classes: 'bg-emerald-50 text-emerald-700' },
  unpaid: { label: 'Unpaid', classes: 'bg-amber-50 text-amber-700' },
  refunded: { label: 'Refunded', classes: 'bg-red-50 text-red-600' },
  none: { label: 'No payment', classes: 'bg-slate-100 text-slate-500' },
};

/** Payment status pill; pass `null` for a booking with no payment record yet. */
@Component({
  selector: 'app-payment-status-badge',
  template: `
    <span class="inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap" [class]="style().classes">{{ style().label }}</span>
  `,
})
export class PaymentStatusBadge {
  readonly status = input.required<PaymentStatus | null>();
  protected readonly style = computed(() => STYLES[this.status() ?? 'none']);
}
