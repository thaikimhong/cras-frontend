import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  LucideCalendarDays,
  LucideLock,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideTrash2,
  LucideX,
} from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { Booking, Doctor, TimeSlot, TimeSlotStatus } from '../../../models';
import { injectFlash, injectNavDate } from '../../../shared/flash';
import { dayLabel, isoDate, minutesBetween, shortTime } from '../../../shared/format';
import { clientPaging, matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { SlotStatusBadge } from '../../../shared/ui/slot-status-badge';
import { BookingService } from '../../bookings/booking.service';
import { DoctorService } from '../../doctors/doctor.service';
import { TimeSlotService } from '../time-slot.service';

const STATUSES: TimeSlotStatus[] = ['available', 'booked', 'completed', 'blocked', 'cancelled'];

@Component({
  selector: 'app-slot-list',
  imports: [
    RouterLink,
    Alert,
    Avatar,
    Dialog,
    PageHeader,
    Pagination,
    SlotStatusBadge,
    LucideCalendarDays,
    LucideLock,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideTrash2,
    LucideX,
  ],
  templateUrl: './slot-list.html',
})
export class SlotList implements OnInit {
  private readonly api = inject(TimeSlotService);
  private readonly bookingApi = inject(BookingService);
  private readonly doctorApi = inject(DoctorService);
  private readonly router = inject(Router);
  private readonly user = inject(AuthService).user;
  readonly roomId = input<string>();
  readonly doctorId = input<string>();

  protected readonly role = computed(() => this.user()?.role.name);
  protected readonly canManage = computed(() => this.role() === 'admin' || this.role() === 'receptionist');
  protected readonly isDoctor = computed(() => this.role() === 'doctor');
  /** GET /bookings now also allows a doctor, scoped server-side to their own slots. */
  protected readonly canViewBookings = computed(() => this.canManage() || this.isDoctor());
  protected readonly statuses = STATUSES;
  protected readonly shortTime = shortTime;
  protected readonly minutesBetween = minutesBetween;
  protected readonly dayLabel = dayLabel;
  protected readonly today = isoDate();

  protected readonly slots = signal<TimeSlot[]>([]);
  private readonly bookingBySlot = signal(new Map<number, Booking>());
  private readonly doctors = signal<Doctor[] | null>(null);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly flash = injectFlash();

  protected readonly date = signal(injectNavDate() ?? isoDate());
  protected readonly doctorFilter = signal<number | null>(null);
  protected readonly roomFilter = signal<number | null>(null);
  protected readonly statusFilter = signal<TimeSlotStatus | ''>('');
  protected readonly search = signal('');

  protected readonly deleting = signal<TimeSlot | null>(null);
  protected readonly busyId = signal<number | null>(null);

  protected readonly doctorOptions = computed(() => {
    const fromApi = this.doctors();
    if (fromApi) return fromApi.map((d) => ({ id: d.id, fullName: d.fullName }));
    const map = new Map(this.slots().map((s) => [s.doctor.id, s.doctor]));
    return [...map.values()];
  });

  protected readonly roomLabel = computed(() => {
    const id = this.roomFilter();
    return id === null ? null : (this.slots().find((s) => s.room.id === id)?.room.roomNumber ?? `Room #${id}`);
  });

  protected readonly filtered = computed(() =>
    this.slots().filter((s) => {
      const booking = this.bookingBySlot().get(s.id);
      return matches(this.search(), s.doctor.fullName, s.room.roomNumber, booking?.patient.fullName, booking?.id, `SL-${s.id}`);
    }),
  );
  protected readonly paging = clientPaging(this.filtered);

  protected readonly counts = computed(() => {
    const counts: Record<TimeSlotStatus, number> = { available: 0, booked: 0, completed: 0, blocked: 0, cancelled: 0 };
    for (const s of this.slots()) counts[s.status]++;
    return counts;
  });

  ngOnInit(): void {
    if (this.roomId()) this.roomFilter.set(Number(this.roomId()));
    if (this.doctorId()) this.doctorFilter.set(Number(this.doctorId()));
    if (this.isDoctor()) this.doctorFilter.set(this.user()!.id);
    this.load();
  }

  protected load(): void {
    const date = this.date() || undefined;
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      slots: this.api.list({
        appointmentDate: date,
        doctorId: this.doctorFilter() ?? undefined,
        roomId: this.roomFilter() ?? undefined,
        status: this.statusFilter() || undefined,
      }),
      bookings: this.canViewBookings()
        ? this.bookingApi.list({ appointmentDate: date }).pipe(catchError(() => of([] as Booking[])))
        : of([] as Booking[]),
      doctors:
        this.canManage() && this.doctors() === null
          ? this.doctorApi.list().pipe(catchError(() => of(null)))
          : of(this.doctors()),
    }).subscribe({
      next: ({ slots, bookings, doctors }) => {
        this.slots.set(slots);
        const map = new Map<number, Booking>();
        for (const b of bookings) {
          const existing = map.get(b.slot.id);
          if (!existing || existing.status === 'cancelled') map.set(b.slot.id, b);
        }
        this.bookingBySlot.set(map);
        this.doctors.set(doctors);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected bookingFor(slot: TimeSlot): Booking | undefined {
    return this.bookingBySlot().get(slot.id);
  }

  protected specialization(doctorId: number): string | null {
    return this.doctors()?.find((d) => d.id === doctorId)?.specialization ?? null;
  }

  protected isLocked(slot: TimeSlot): boolean {
    return !!this.bookingFor(slot) || slot.status !== 'available';
  }

  protected setDate(value: string): void {
    this.date.set(value);
    this.paging.reset();
    this.load();
  }

  protected setDoctor(value: string): void {
    this.doctorFilter.set(value === '' ? null : Number(value));
    this.paging.reset();
    this.load();
  }

  protected setStatus(value: TimeSlotStatus | ''): void {
    this.statusFilter.set(value);
    this.paging.reset();
    this.load();
  }

  protected clearRoom(): void {
    this.roomFilter.set(null);
    this.router.navigate([], { queryParams: {} });
    this.load();
  }

  protected resetFilters(): void {
    this.date.set(isoDate());
    if (!this.isDoctor()) this.doctorFilter.set(null);
    this.roomFilter.set(null);
    this.statusFilter.set('');
    this.search.set('');
    this.paging.reset();
    this.load();
  }

  protected confirmDelete(slot: TimeSlot): void {
    this.deleting.set(null);
    this.busyId.set(slot.id);
    this.actionError.set(null);
    this.api.delete(slot.id).subscribe({
      next: () => {
        this.slots.update((list) => list.filter((s) => s.id !== slot.id));
        this.flash.set(`Slot ${shortTime(slot.startTime)}–${shortTime(slot.endTime)} with ${slot.doctor.fullName} deleted.`);
        this.busyId.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(apiErrorMessage(err));
        this.busyId.set(null);
      },
    });
  }
}
