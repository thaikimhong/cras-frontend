import { KeyValuePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LucideCreditCard, LucidePlus, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Booking, Payment, PaymentMethod, PaymentStatus } from '../../../models';
import { injectFlash } from '../../../shared/flash';
import { dayLabel, clockTime } from '../../../shared/format';
import { clientPaging, matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { PaymentStatusBadge } from '../../../shared/ui/payment-status-badge';
import { BookingService } from '../../bookings/booking.service';
import { PAYMENT_METHOD_LABELS, PAYMENT_NEXT_STATUS, PaymentService } from '../payment.service';

type StatusFilter = PaymentStatus | 'none' | '';

/**
 * Rows are bookings (GET /bookings, date-filtered) — a booking's embedded
 * `payment` already has id/status/amount. GET /payments (new endpoint) is
 * loaded once per page load to add method + transaction reference by id,
 * replacing the previous per-row GET /payments/:id workaround.
 */
@Component({
  selector: 'app-payment-list',
  imports: [
    KeyValuePipe,
    RouterLink,
    Alert,
    Avatar,
    Dialog,
    PageHeader,
    Pagination,
    PaymentStatusBadge,
    LucideCreditCard,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
  ],
  templateUrl: './payment-list.html',
})
export class PaymentList {
  private readonly bookingApi = inject(BookingService);
  private readonly api = inject(PaymentService);

  protected readonly methodLabels = PAYMENT_METHOD_LABELS;
  protected readonly nextStatus = PAYMENT_NEXT_STATUS;
  protected readonly dayLabel = dayLabel;
  protected readonly clockTime = clockTime;

  protected readonly bookings = signal<Booking[]>([]);
  /** GET /payments, keyed by id — gives method + transaction ref for a booking's embedded payment. */
  protected readonly details = signal(new Map<number, Payment>());
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly flash = injectFlash();

  protected readonly date = signal('');
  protected readonly statusFilter = signal<StatusFilter>('');
  protected readonly methodFilter = signal<PaymentMethod | ''>('');
  protected readonly search = signal('');
  protected readonly confirming = signal<{ booking: Booking; to: PaymentStatus } | null>(null);
  protected readonly busyId = signal<number | null>(null);

  protected readonly filtered = computed(() => {
    const status = this.statusFilter();
    const method = this.methodFilter();
    return this.bookings().filter((b) => {
      if (status !== '' && (status === 'none' ? !!b.payment : b.payment?.paymentStatus !== status)) return false;
      if (method !== '' && this.details().get(b.payment?.id ?? -1)?.paymentMethod !== method) return false;
      return matches(this.search(), b.id, b.patient.fullName, b.slot.doctor.fullName, b.slot.department?.name, this.details().get(b.payment?.id ?? -1)?.transactionRef);
    });
  });
  protected readonly paging = clientPaging(this.filtered);

  protected readonly summary = computed(() => {
    let collected = 0;
    let outstanding = 0;
    let refunded = 0;
    const count = { paid: 0, unpaid: 0, refunded: 0, none: 0 };
    for (const b of this.bookings()) {
      const p = b.payment;
      if (!p) {
        if (b.status !== 'cancelled') count.none++;
        continue;
      }
      const amount = Number(p.amount);
      count[p.paymentStatus]++;
      if (p.paymentStatus === 'paid') collected += amount;
      else if (p.paymentStatus === 'unpaid') outstanding += amount;
      else refunded += amount;
    }
    return { collected, outstanding, refunded, count };
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      bookings: this.bookingApi.list({ appointmentDate: this.date() || undefined }),
      payments: this.api.list(),
    }).subscribe({
      next: ({ bookings, payments }) => {
        this.bookings.set(bookings);
        this.details.set(new Map(payments.map((p) => [p.id, p])));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected setDate(value: string): void {
    this.date.set(value);
    this.paging.reset();
    this.load();
  }

  protected setStatus(value: StatusFilter): void {
    this.statusFilter.set(value);
    this.paging.reset();
  }

  protected setMethod(value: PaymentMethod | ''): void {
    this.methodFilter.set(value);
    this.paging.reset();
  }

  protected resetFilters(): void {
    this.date.set('');
    this.statusFilter.set('');
    this.methodFilter.set('');
    this.search.set('');
    this.paging.reset();
    this.load();
  }

  protected money(value: number | string): string {
    return Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  }

  /** PUT /payments/:id/status — unpaid → paid, paid → refunded. */
  protected setPaymentStatus(booking: Booking, to: PaymentStatus): void {
    const payment = booking.payment!;
    this.confirming.set(null);
    this.busyId.set(payment.id);
    this.actionError.set(null);
    this.api.setStatus(payment.id, to).subscribe({
      next: (updated) => {
        this.bookings.update((list) =>
          list.map((b) => (b.id === booking.id ? { ...b, payment: { ...payment, paymentStatus: updated.paymentStatus } } : b)),
        );
        this.details.update((map) => new Map(map).set(updated.id, updated));
        this.flash.set(`Payment for #${booking.id} marked ${updated.paymentStatus}.`);
        this.busyId.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(`#${booking.id}: ${apiErrorMessage(err)}`);
        this.busyId.set(null);
      },
    });
  }
}
