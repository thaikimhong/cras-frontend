import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map, startWith, switchMap } from 'rxjs';
import { LucideLoaderCircle, LucideLock, LucideReceipt } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Booking, Payment, PaymentMethod, PaymentStatus } from '../../../models';
import { clockTime, dayLabel } from '../../../shared/format';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { PageHeader } from '../../../shared/ui/page-header';
import { PaymentStatusBadge } from '../../../shared/ui/payment-status-badge';
import { BookingService } from '../../bookings/booking.service';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_NEXT_STATUS,
  PaymentService,
} from '../payment.service';

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

@Component({
  selector: 'app-payment-form',
  imports: [ReactiveFormsModule, RouterLink, Alert, Avatar, PageHeader, PaymentStatusBadge, LucideLoaderCircle, LucideLock, LucideReceipt],
  templateUrl: './payment-form.html',
})
export class PaymentForm implements OnInit {
  private readonly api = inject(PaymentService);
  private readonly bookingApi = inject(BookingService);
  private readonly router = inject(Router);

  readonly id = input<string>();
  readonly bookingId = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly methods = Object.entries(PAYMENT_METHOD_LABELS) as [PaymentMethod, string][];
  protected readonly nextStatus = PAYMENT_NEXT_STATUS;
  protected readonly dayLabel = dayLabel;
  protected readonly clockTime = clockTime;

  protected readonly form = inject(NonNullableFormBuilder).group({
    bookingId: ['', Validators.required],
    amount: ['', [Validators.required, Validators.pattern(AMOUNT_PATTERN), Validators.min(0.01)]],
    paymentMethod: ['' as PaymentMethod | ''],
    paymentStatus: ['paid' as 'paid' | 'unpaid'],
    transactionRef: ['', Validators.maxLength(100)],
    description: [''],
  });
  private readonly value = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  protected readonly bookings = signal<Booking[]>([]);
  protected readonly payment = signal<Payment | null>(null);
  private readonly editBooking = signal<Booking | null>(null);

  protected readonly booking = computed(
    () => this.editBooking() ?? this.bookings().find((b) => b.id === this.value().bookingId) ?? null,
  );
  protected readonly amount = computed(() => {
    const n = Number(this.value().amount);
    return Number.isFinite(n) && n > 0 ? n : 0;
  });
  protected readonly readOnly = computed(() => this.payment()?.paymentStatus === 'refunded');

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly statusBusy = signal(false);

  ngOnInit(): void {
    const id = this.id();
    if (id !== undefined) {
      this.form.controls.bookingId.disable();
      this.api
        .get(Number(id))
        .pipe(switchMap((payment) => this.bookingApi.get(payment.bookingId).pipe(map((booking) => ({ payment, booking })))))
        .subscribe({
          next: ({ payment, booking }) => {
            this.payment.set(payment);
            this.editBooking.set(booking);
            this.form.patchValue({
              bookingId: booking.id,
              amount: payment.amount,
              paymentMethod: payment.paymentMethod ?? '',
              transactionRef: payment.transactionRef ?? '',
              description: payment.description ?? '',
            });
            if (payment.paymentStatus === 'refunded') this.form.disable();
            this.loading.set(false);
          },
          error: (err: unknown) => this.fail(err),
        });
      return;
    }

    this.bookingApi
      .list()
      .pipe(map((all) => all.filter((b) => !b.payment && b.status !== 'cancelled')))
      .subscribe({
        next: (bookings) => {
          this.bookings.set(bookings);
          const preset = this.bookingId();
          if (preset && bookings.some((b) => b.id === preset)) this.form.controls.bookingId.setValue(preset);
          this.loading.set(false);
        },
        error: (err: unknown) => this.fail(err),
      });
  }

  private fail(err: unknown): void {
    this.loadError.set(apiErrorMessage(err));
    this.loading.set(false);
  }

  protected invalid(field: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || c.dirty);
  }

  protected money(value: number | string): string {
    return Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const amount = Number(v.amount);
    const ref = v.transactionRef.trim();
    const description = v.description.trim();
    const existing = this.payment();

    this.saving.set(true);
    this.saveError.set(null);
    const request = existing
      ? this.api.update(existing.id, {
          amount,
          paymentMethod: v.paymentMethod || null,
          transactionRef: ref || null,
          description: description || null,
        })
      : this.api.create({
          bookingId: v.bookingId,
          amount,
          paymentStatus: v.paymentStatus,
          ...(v.paymentMethod ? { paymentMethod: v.paymentMethod } : {}),
          ...(ref ? { transactionRef: ref } : {}),
          ...(description ? { description } : {}),
        });

    request.subscribe({
      next: (payment) =>
        this.router.navigateByUrl('/payments', {
          state: { flash: `Payment for #${payment.bookingId} ${existing ? 'updated' : 'recorded'} (${this.money(payment.amount)}, ${payment.paymentStatus}).` },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }

  protected advanceStatus(to: PaymentStatus): void {
    const payment = this.payment();
    if (!payment) return;
    this.statusBusy.set(true);
    this.saveError.set(null);
    this.api.setStatus(payment.id, to).subscribe({
      next: (updated) => {
        this.payment.set(updated);
        if (updated.paymentStatus === 'refunded') this.form.disable();
        this.statusBusy.set(false);
      },
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.statusBusy.set(false);
      },
    });
  }
}
