import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { apiErrorMessage, isUnauthorized } from '../../core/api/api';
import { Booking, BookingStatus } from '../../models';
import { isoDate } from '../../shared/format';
import { BookingService } from '../bookings/booking.service';

const ACTIVE: BookingStatus[] = ['pending_payment', 'confirmed', 'arrived'];

const when = (b: Booking) => `${b.slot.appointmentDate} ${b.slot.startTime}`;

@Injectable({ providedIn: 'root' })
export class PortalService {
  private readonly api = inject(BookingService);

  readonly bookings = signal<Booking[]>([]);
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  /** True when the last load() failed because no one is signed in. */
  readonly unauthorized = signal(false);
  readonly upcoming = computed(() =>
    this.bookings()
      .filter((b) => ACTIVE.includes(b.status) && b.slot.appointmentDate >= isoDate())
      .sort((a, b) => when(a).localeCompare(when(b))),
  );

  readonly history = computed(() => {
    const upcoming = new Set(this.upcoming().map((b) => b.id));
    return this.bookings()
      .filter((b) => !upcoming.has(b.id))
      .sort((a, b) => when(b).localeCompare(when(a)));
  });

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.unauthorized.set(false);
    this.api.list().subscribe({
      next: (bookings) => {
        this.bookings.set(bookings);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        if (isUnauthorized(err)) {
          this.unauthorized.set(true);
        } else {
          this.error.set(apiErrorMessage(err));
        }
        this.loading.set(false);
      },
    });
  }

  ensureLoaded(): void {
    if (!this.loaded() && !this.loading()) this.load();
  }

  book(
    slotId: number,
    complaintNotes?: string,
    guest?: { name: string; phone: string; email?: string },
  ): Observable<Booking> {
    return this.api
      .create({
        slotId,
        ...(complaintNotes ? { complaintNotes } : {}),
        ...(guest ? { guestName: guest.name, guestPhone: guest.phone, ...(guest.email ? { guestEmail: guest.email } : {}) } : {}),
      })
      .pipe(tap((booking) => this.bookings.update((list) => [booking, ...list])));
  }

  cancel(id: string): Observable<Booking> {
    return this.api.act(id, 'cancel').pipe(tap((updated) => this.replace(updated)));
  }

  lookup(id: string): Observable<Booking> {
    return this.api.get(id);
  }

  reset(): void {
    this.bookings.set([]);
    this.loaded.set(false);
  }

  private replace(updated: Booking): void {
    this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
  }
}
