import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, forkJoin, of } from 'rxjs';
import { ApiResponse, Booking, BookingStatus, Doctor, TimeSlot } from '../../models';
import { API_URL, apiErrorMessage, unwrap } from '../../core/api/api';
import { AuthService } from '../../core/auth/auth.service';
import { isoDate, minutesBetween } from '../../shared/format';

type BookingAction = 'check-in' | 'complete' | 'no-show';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly date = signal(isoDate());
  readonly slots = signal<TimeSlot[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly doctors = signal<Doctor[] | null>(null);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly busyBookingId = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  load(date = this.date()): void {
    const role = this.auth.user()?.role.name;
    this.date.set(date);
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      slots: this.get<TimeSlot[]>(`/time-slots?appointmentDate=${date}`),
      bookings: role === 'doctor' ? of([]) : this.get<Booking[]>(`/bookings?appointmentDate=${date}`),
      doctors: role === 'admin' ? this.get<Doctor[]>('/doctors') : of(null),
    }).subscribe({
      next: ({ slots, bookings, doctors }) => {
        this.slots.set(slots);
        this.bookings.set(bookings);
        this.doctors.set(doctors);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  checkIn(id: string): void {
    this.act(id, 'check-in');
  }

  complete(id: string): void {
    this.act(id, 'complete');
  }

  markNoShow(id: string): void {
    this.act(id, 'no-show');
  }

  readonly occupancy = computed(() => {
    const slots = this.slots();
    const occupied = slots.filter((s) => s.status === 'booked' || s.status === 'completed').length;
    return {
      occupied,
      total: slots.length,
      rate: slots.length ? Math.round((occupied / slots.length) * 1000) / 10 : 0,
    };
  });

  readonly bookingCounts = computed(() => {
    const counts: Record<BookingStatus, number> = {
      pending_payment: 0,
      confirmed: 0,
      arrived: 0,
      completed: 0,
      no_show: 0,
      cancelled: 0,
    };
    for (const b of this.bookings()) counts[b.status]++;
    return { total: this.bookings().length, ...counts };
  });

  readonly noShow = computed(() => {
    const bookings = this.bookings();
    const noShows = bookings.filter((b) => b.status === 'no_show');
    const minutesLost = noShows.reduce((sum, b) => sum + minutesBetween(b.slot.startTime, b.slot.endTime), 0);
    return {
      count: noShows.length,
      rate: bookings.length ? Math.round((noShows.length / bookings.length) * 1000) / 10 : 0,
      minutesLost,
    };
  });

  readonly doctorsOnDuty = computed(() => {
    const onDutyIds = new Set(this.slots().filter((s) => s.status !== 'blocked').map((s) => s.doctor.id));
    const onDuty = this.scheduledDoctors().filter((d) => onDutyIds.has(d.id));
    const all = this.doctors();
    return { onDuty, totalActive: all ? all.filter((d) => d.isActive).length : this.scheduledDoctors().length };
  });

  readonly scheduledDoctors = computed(() => {
    const byId = new Map(this.slots().map((s) => [s.doctor.id, s.doctor]));
    return [...byId.values()].sort((a, b) => a.id - b.id);
  });

  readonly recentBookings = computed(() =>
    [...this.bookings()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );

  slotsFor(doctorId: number): TimeSlot[] {
    return this.slots()
      .filter((s) => s.doctor.id === doctorId)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  bookingForSlot(slotId: number): Booking | undefined {
    return this.bookings().find((b) => b.slot.id === slotId && b.status !== 'cancelled');
  }

  departmentFor(doctorId: number): string | null {
    const fromDoctors = this.doctors()?.find((d) => d.id === doctorId)?.department.name;
    const fromBookings = this.bookings().find((b) => b.slot.doctor.id === doctorId)?.slot.department?.name;
    return fromDoctors ?? fromBookings ?? null;
  }

  private get<T>(path: string): Observable<T> {
    return this.http.get<ApiResponse<T>>(`${API_URL}${path}`).pipe(unwrap());
  }

  private act(id: string, action: BookingAction): void {
    this.busyBookingId.set(id);
    this.actionError.set(null);
    this.http
      .put<ApiResponse<Booking>>(`${API_URL}/bookings/${encodeURIComponent(id)}/${action}`, {})
      .pipe(unwrap())
      .subscribe({
        next: (updated) => {
          this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
          this.busyBookingId.set(null);
        },
        error: (err: unknown) => {
          this.actionError.set(`${id}: ${apiErrorMessage(err)}`);
          this.busyBookingId.set(null);
        },
      });
  }
}
