import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendarPlus, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Booking, BookingStatus } from '../../../models';
import { clockTime, dayLabel, minutesBetween } from '../../../shared/format';
import { matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { BookingStatusBadge } from '../../../shared/ui/booking-status-badge';
import { Dialog } from '../../../shared/ui/dialog';
import { PaymentStatusBadge } from '../../../shared/ui/payment-status-badge';
import { SignInPrompt } from '../../../shared/ui/sign-in-prompt';
import { PortalService } from '../portal.service';

@Component({
  selector: 'app-my-visits',
  imports: [RouterLink, Alert, BookingStatusBadge, Dialog, PaymentStatusBadge, SignInPrompt, LucideCalendarPlus, LucideRefreshCw, LucideSearch],
  templateUrl: './my-visits.html',
})
export class MyVisits {
  protected readonly portal = inject(PortalService);

  readonly mode = input<'upcoming' | 'history'>('upcoming');

  protected readonly dayLabel = dayLabel;
  protected readonly clockTime = clockTime;
  protected readonly minutesBetween = minutesBetween;

  protected readonly search = signal('');
  protected readonly statusFilter = signal<BookingStatus | ''>('');
  protected readonly cancelling = signal<Booking | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly flash = signal<string | null>(null);

  protected readonly isHistory = computed(() => this.mode() === 'history');
  protected readonly rows = computed(() => {
    const status = this.statusFilter();
    const source = this.isHistory() ? this.portal.history() : this.portal.upcoming();
    return source.filter(
      (b) =>
        (status === '' || b.status === status) &&
        matches(this.search(), b.id, b.slot.doctor.fullName, b.slot.department?.name, b.slot.room.roomNumber, b.complaintNotes),
    );
  });

  constructor() {
    this.portal.ensureLoaded();
  }

  protected canCancel(b: Booking): boolean {
    return b.status === 'confirmed' || b.status === 'pending_payment';
  }

  protected cancel(b: Booking): void {
    this.cancelling.set(null);
    this.busyId.set(b.id);
    this.actionError.set(null);
    this.portal.cancel(b.id).subscribe({
      next: () => {
        this.flash.set(`Booking #${b.id} cancelled.`);
        this.busyId.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(`#${b.id}: ${apiErrorMessage(err)}`);
        this.busyId.set(null);
      },
    });
  }
}
