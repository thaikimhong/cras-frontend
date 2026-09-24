import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendarCheck, LucidePlus, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { Booking, BookingStatus } from '../../../models';
import { injectFlash } from '../../../shared/flash';
import { clockTime, dayLabel, isoDate, minutesBetween } from '../../../shared/format';
import { clientPaging, matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { BookingStatusBadge } from '../../../shared/ui/booking-status-badge';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { PaymentStatusBadge } from '../../../shared/ui/payment-status-badge';
import { BookingAction, BookingService, canTransition } from '../booking.service';

const STATUS_OPTIONS: { value: BookingStatus; label: string }[] = [
  { value: 'pending_payment', label: 'Pending Payment' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'arrived', label: 'Arrived' },
  { value: 'completed', label: 'Completed' },
  { value: 'no_show', label: 'No-Show' },
  { value: 'cancelled', label: 'Cancelled' },
];

const ACTION_LABELS: Record<BookingAction, string> = {
  'check-in': 'Check-In',
  complete: 'Complete',
  'no-show': 'No-Show',
  cancel: 'Cancel',
};

@Component({
  selector: 'app-booking-list',
  imports: [
    RouterLink,
    Alert,
    Avatar,
    BookingStatusBadge,
    Dialog,
    PageHeader,
    Pagination,
    PaymentStatusBadge,
    LucideCalendarCheck,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
  ],
  templateUrl: './booking-list.html',
})
export class BookingList implements OnInit {
  private readonly api = inject(BookingService);
  private readonly user = inject(AuthService).user;

  readonly q = input<string>();

  protected readonly isPatient = computed(() => this.user()?.role.name === 'patient');
  protected readonly isStaff = computed(() => !this.isPatient());
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly actionLabels = ACTION_LABELS;
  protected readonly clockTime = clockTime;
  protected readonly dayLabel = dayLabel;
  protected readonly minutesBetween = minutesBetween;

  protected readonly bookings = signal<Booking[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly flash = injectFlash();

  protected readonly date = signal('');
  protected readonly statusFilter = signal<BookingStatus | ''>('');
  protected readonly doctorFilter = signal<number | null>(null);
  protected readonly departmentFilter = signal<number | null>(null);
  protected readonly search = signal('');

  protected readonly viewing = signal<Booking | null>(null);
  protected readonly confirming = signal<{ booking: Booking; action: BookingAction } | null>(null);
  protected readonly busyId = signal<string | null>(null);

  protected readonly doctorOptions = computed(() => {
    const map = new Map(this.bookings().map((b) => [b.slot.doctor.id, b.slot.doctor]));
    return [...map.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
  });
  protected readonly departmentOptions = computed(() => {
    const map = new Map(this.bookings().filter((b) => b.slot.department).map((b) => [b.slot.department!.id, b.slot.department!]));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  });

  protected readonly filtered = computed(() => {
    const doctor = this.doctorFilter();
    const dept = this.departmentFilter();
    return this.bookings().filter(
      (b) =>
        (doctor === null || b.slot.doctor.id === doctor) &&
        (dept === null || b.slot.department?.id === dept) &&
        matches(this.search(), b.id, b.patient.fullName, b.patient.username, b.slot.doctor.fullName, b.slot.room.roomNumber),
    );
  });
  protected readonly paging = clientPaging(this.filtered);

  protected readonly counts = computed(() => {
    const list = this.bookings();
    const n = (...s: BookingStatus[]) => list.filter((b) => s.includes(b.status)).length;
    return {
      total: list.length,
      active: n('pending_payment', 'confirmed', 'arrived'),
      completed: n('completed'),
      closed: n('cancelled', 'no_show'),
    };
  });

  ngOnInit(): void {
    if (this.isStaff()) this.date.set(isoDate());
    if (this.q()) {
      this.search.set(this.q()!);
      this.date.set('');
    }
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list({ appointmentDate: this.date() || undefined, status: this.statusFilter() || undefined }).subscribe({
      next: (bookings) => {
        this.bookings.set(bookings);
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

  protected setStatus(value: BookingStatus | ''): void {
    this.statusFilter.set(value);
    this.paging.reset();
    this.load();
  }

  protected setLocal(target: { set(v: number | null): void }, value: string): void {
    target.set(value === '' ? null : Number(value));
    this.paging.reset();
  }

  protected resetFilters(): void {
    this.date.set(this.isStaff() ? isoDate() : '');
    this.statusFilter.set('');
    this.doctorFilter.set(null);
    this.departmentFilter.set(null);
    this.search.set('');
    this.paging.reset();
    this.load();
  }

  protected actionsFor(booking: Booking): BookingAction[] {
    const allowed: BookingAction[] = this.isStaff() ? ['check-in', 'complete', 'no-show', 'cancel'] : ['cancel'];
    return allowed.filter((a) => canTransition(booking.status, a));
  }

  protected run(booking: Booking, action: BookingAction): void {
    if (action === 'cancel' || action === 'no-show') {
      this.confirming.set({ booking, action });
      return;
    }
    this.perform(booking, action);
  }

  protected perform(booking: Booking, action: BookingAction): void {
    this.confirming.set(null);
    this.busyId.set(booking.id);
    this.actionError.set(null);
    this.api.act(booking.id, action).subscribe({
      next: (updated) => {
        this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
        if (this.viewing()?.id === updated.id) this.viewing.set(updated);
        this.busyId.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(`#${booking.id}: ${apiErrorMessage(err)}`);
        this.busyId.set(null);
      },
    });
  }
}
