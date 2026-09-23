import { Component, computed, inject, signal } from '@angular/core';
import {
  LucideCalendarDays,
  LucideChartColumn,
  LucideChevronLeft,
  LucideChevronRight,
  LucideCircleAlert,
  LucideCircleCheck,
  LucideDownload,
  LucidePlus,
  LucideRefreshCw,
  LucideUserRound,
} from '@lucide/angular';
import { Booking, BookingStatus, TimeSlot } from '../../models';
import { Avatar } from '../../shared/ui/avatar';
import { BookingStatusBadge } from '../../shared/ui/booking-status-badge';
import { clockTime, dayLabel, isoDate, minutesBetween, shortTime } from '../../shared/format';
import { DashboardService } from './dashboard.service';

type SlotCardKind = 'booked' | 'completed' | 'no_show' | 'open' | 'blocked' | 'cancelled';

interface SlotCard {
  slot: TimeSlot;
  kind: SlotCardKind;
  booking?: Booking;
}

/** No-show rate at or above this is flagged "High risk". */
const NO_SHOW_ALERT_RATE = 10;

@Component({
  selector: 'app-dashboard',
  imports: [
    Avatar,
    BookingStatusBadge,
    LucideCalendarDays,
    LucideChartColumn,
    LucideChevronLeft,
    LucideChevronRight,
    LucideCircleAlert,
    LucideCircleCheck,
    LucideDownload,
    LucidePlus,
    LucideRefreshCw,
    LucideUserRound,
  ],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly data = inject(DashboardService);
  protected readonly shortTime = shortTime;
  protected readonly clockTime = clockTime;

  protected readonly dateLabel = computed(() => dayLabel(this.data.date()));
  protected readonly isToday = computed(() => this.data.date() === isoDate());

  constructor() {
    this.data.load();
  }

  protected changeDate(value: string): void {
    if (!value) return;
    this.doctorIndex.set(0);
    this.data.load(value);
  }

  protected readonly noShowAlert = computed(() => this.data.noShow().rate >= NO_SHOW_ALERT_RATE);

  protected readonly bookingChips = computed(() => {
    const c = this.data.bookingCounts();
    return [
      { label: 'Completed', count: c.completed, classes: 'bg-emerald-50 text-emerald-700' },
      { label: 'Arrived', count: c.arrived, classes: 'bg-blue-50 text-blue-700' },
      { label: 'Confirmed', count: c.confirmed, classes: 'bg-orange-50 text-orange-700' },
      { label: 'Pending', count: c.pending_payment, classes: 'bg-amber-50 text-amber-700' },
    ].filter((chip) => chip.count > 0);
  });

  // --- Today's schedule panel -------------------------------------------------
  private readonly doctorIndex = signal(0);

  protected readonly scheduleDoctor = computed(() => {
    const doctors = this.data.scheduledDoctors();
    return doctors[Math.min(this.doctorIndex(), doctors.length - 1)];
  });

  protected readonly scheduleCards = computed<SlotCard[]>(() => {
    const doctor = this.scheduleDoctor();
    if (!doctor) return [];
    return this.data.slotsFor(doctor.id).map((slot) => {
      const booking = this.data.bookingForSlot(slot.id);
      return { slot, booking, kind: this.cardKind(slot, booking) };
    });
  });

  protected readonly scheduleMeta = computed(() => {
    const cards = this.scheduleCards();
    const first = cards[0];
    if (!first) return null;
    return {
      department: this.data.departmentFor(first.slot.doctor.id),
      room: first.slot.room.roomNumber,
      slotMinutes: minutesBetween(first.slot.startTime, first.slot.endTime),
    };
  });

  protected readonly canPrev = computed(() => this.doctorIndex() > 0);
  protected readonly canNext = computed(() => this.doctorIndex() < this.data.scheduledDoctors().length - 1);

  protected prevDoctor(): void {
    if (this.canPrev()) this.doctorIndex.update((i) => i - 1);
  }

  protected nextDoctor(): void {
    if (this.canNext()) this.doctorIndex.update((i) => i + 1);
  }

  private cardKind(slot: TimeSlot, booking: Booking | undefined): SlotCardKind {
    if (booking?.status === 'completed') return 'completed';
    if (booking?.status === 'no_show') return 'no_show';
    if (booking) return 'booked';
    if (slot.status === 'blocked') return 'blocked';
    if (slot.status === 'cancelled') return 'cancelled';
    return 'open';
  }

  // --- Recent bookings table --------------------------------------------------
  protected readonly statusFilter = signal<BookingStatus | 'all'>('all');

  protected readonly statusOptions: { value: BookingStatus | 'all'; label: string }[] = [
    { value: 'all', label: 'All statuses' },
    { value: 'pending_payment', label: 'Pending Payment' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'arrived', label: 'Arrived' },
    { value: 'completed', label: 'Completed' },
    { value: 'no_show', label: 'No-Show' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  protected readonly tableRows = computed(() => {
    const filter = this.statusFilter();
    const rows = this.data.recentBookings();
    return filter === 'all' ? rows : rows.filter((b) => b.status === filter);
  });

  protected exportCsv(): void {
    const header = ['Booking ID', 'Patient', 'Doctor', 'Room', 'Date', 'Time', 'Status'];
    const lines = this.tableRows().map((b) =>
      [
        b.id,
        b.patient.fullName,
        b.slot.doctor.fullName,
        b.slot.room.roomNumber,
        b.slot.appointmentDate,
        shortTime(b.slot.startTime),
        b.status,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-${this.data.date()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
