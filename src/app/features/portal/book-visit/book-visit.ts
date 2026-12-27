import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCircleCheck, LucideInfo, LucideLoaderCircle } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { Booking, TimeSlot } from '../../../models';
import { clockTime, dayLabel, isoDate, minutesBetween, shortTime } from '../../../shared/format';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { BookingStatusBadge } from '../../../shared/ui/booking-status-badge';
import { Dialog } from '../../../shared/ui/dialog';
import { TimeSlotService } from '../../schedules/time-slot.service';
import { PortalService } from '../portal.service';

type SlotState = 'free' | 'chosen' | 'taken' | 'blocked';

interface DoctorCard {
  id: number;
  fullName: string;
  rooms: string[];
  freeCount: number;
  nextFree: TimeSlot | null;
  /** Why there's no free slot, when freeCount is 0 — for the right message instead of a blanket "Fully booked". */
  unavailableReason: 'booked' | 'past' | 'closed' | null;
}

const NOON = '12:00';

function nowHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-book-visit',
  imports: [RouterLink, Alert, Avatar, BookingStatusBadge, Dialog, LucideCircleCheck, LucideInfo, LucideLoaderCircle],
  templateUrl: './book-visit.html',
})
export class BookVisit {
  private readonly slotApi = inject(TimeSlotService);
  protected readonly portal = inject(PortalService);
  protected readonly user = inject(AuthService).user;

  protected readonly today = isoDate();
  protected readonly shortTime = shortTime;
  protected readonly clockTime = clockTime;
  protected readonly dayLabel = dayLabel;

  protected readonly date = signal(this.today);
  protected readonly onlyFree = signal(true);
  protected readonly morning = signal(false);
  protected readonly afternoon = signal(false);

  protected readonly slots = signal<TimeSlot[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly doctorId = signal<number | null>(null);
  protected readonly slotId = signal<number | null>(null);
  protected readonly notes = signal('');
  /** Contact details for a guest (no account) booking. */
  protected readonly guestName = signal('');
  protected readonly guestPhone = signal('');
  protected readonly guestEmail = signal('');
  protected readonly booking = signal(false);
  protected readonly bookError = signal<string | null>(null);
  protected readonly booked = signal<Booking | null>(null);
  protected readonly cancelling = signal<Booking | null>(null);
  protected readonly cancelError = signal<string | null>(null);

  private inTimeFilter(slot: TimeSlot): boolean {
    const m = this.morning();
    const a = this.afternoon();
    if (m === a) return true;
    return m ? shortTime(slot.startTime) < NOON : shortTime(slot.startTime) >= NOON;
  }

  protected stateOf(slot: TimeSlot): SlotState {
    if (slot.id === this.slotId()) return 'chosen';
    if (slot.status === 'blocked') return 'blocked';
    const started = slot.appointmentDate === this.today && shortTime(slot.startTime) <= nowHm();
    return slot.status === 'available' && !started ? 'free' : 'taken';
  }

  protected readonly doctors = computed<DoctorCard[]>(() => {
    const byDoctor = new Map<number, TimeSlot[]>();
    for (const s of this.slots()) byDoctor.set(s.doctor.id, [...(byDoctor.get(s.doctor.id) ?? []), s]);
    const cards = [...byDoctor.values()].map((slots) => {
      const relevant = slots.filter((s) => this.inTimeFilter(s));
      const free = relevant.filter((s) => this.stateOf(s) !== 'taken' && this.stateOf(s) !== 'blocked');
      const hasReservedSlot = relevant.some((s) => s.status === 'booked');
      const allJustPassed =
        free.length === 0 && !hasReservedSlot && this.date() === this.today && relevant.every((s) => s.status === 'available');
      return {
        id: slots[0].doctor.id,
        fullName: slots[0].doctor.fullName,
        rooms: [...new Set(slots.map((s) => s.room.roomNumber))],
        freeCount: free.length,
        nextFree: free[0] ?? null,
        unavailableReason: hasReservedSlot ? 'booked' : allJustPassed ? 'past' : relevant.length > 0 ? 'closed' : null,
      } satisfies DoctorCard;
    });
    return cards
      .filter((c) => !this.onlyFree() || c.freeCount > 0)
      .sort((a, b) => Number(b.freeCount > 0) - Number(a.freeCount > 0) || a.fullName.localeCompare(b.fullName));
  });

  protected readonly doctor = computed(() => this.doctors().find((d) => d.id === this.doctorId()) ?? null);
  protected readonly times = computed(() =>
    this.slots().filter((s) => s.doctor.id === this.doctorId() && this.inTimeFilter(s)),
  );
  protected readonly selected = computed(() => this.slots().find((s) => s.id === this.slotId()) ?? null);
  protected readonly slotMinutes = computed(() => {
    const first = this.times()[0];
    return first ? minutesBetween(first.startTime, first.endTime) : null;
  });
  protected readonly nextVisit = computed(() => this.portal.upcoming()[0] ?? null);
  protected readonly recent = computed(() => this.portal.history().slice(0, 3));

  constructor() {
    this.portal.ensureLoaded();
    this.load();
  }

  protected readonly needsGuestDetails = computed(() => !this.user());
  protected readonly canConfirm = computed(
    () => !this.needsGuestDetails() || (this.guestName().trim().length >= 2 && this.guestPhone().trim().length >= 6),
  );

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.slotApi.list({ appointmentDate: this.date() }).subscribe({
      next: (slots) => {
        this.slots.set(slots);
        this.loading.set(false);
        if (!this.doctors().some((d) => d.id === this.doctorId())) this.doctorId.set(this.doctors()[0]?.id ?? null);
        if (this.selected() && this.stateOf(this.selected()!) !== 'chosen') this.slotId.set(null);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected setDate(value: string): void {
    if (!value) return;
    this.date.set(value < this.today ? this.today : value);
    this.slotId.set(null);
    this.load();
  }

  protected reset(): void {
    this.onlyFree.set(true);
    this.morning.set(false);
    this.afternoon.set(false);
    this.setDate(this.today);
  }

  protected chooseDoctor(id: number): void {
    this.doctorId.set(id);
    this.slotId.set(null);
    this.bookError.set(null);
  }

  protected chooseSlot(slot: TimeSlot): void {
    const state = this.stateOf(slot);
    if (state === 'free' || state === 'chosen') {
      this.slotId.set(state === 'chosen' ? null : slot.id);
      this.bookError.set(null);
    }
  }

  protected confirm(): void {
    const slot = this.selected();
    if (!slot || !this.canConfirm()) return;
    this.booking.set(true);
    this.bookError.set(null);
    const guest = this.needsGuestDetails()
      ? { name: this.guestName().trim(), phone: this.guestPhone().trim(), email: this.guestEmail().trim() || undefined }
      : undefined;
    this.portal.book(slot.id, this.notes().trim() || undefined, guest).subscribe({
      next: (booking) => {
        this.booked.set(booking);
        this.slotId.set(null);
        this.notes.set('');
        this.booking.set(false);
        this.load();
      },
      error: (err: unknown) => {
        this.bookError.set(apiErrorMessage(err));
        this.booking.set(false);
        this.load();
      },
    });
  }

  protected cancel(booking: Booking): void {
    this.cancelling.set(null);
    this.cancelError.set(null);
    this.portal.cancel(booking.id).subscribe({
      next: () => this.load(),
      error: (err: unknown) => this.cancelError.set(apiErrorMessage(err)),
    });
  }
}
