import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { LucideArrowLeft, LucidePhone, LucideSearch } from '@lucide/angular';
import { apiErrorMessage } from '../../core/api/api';
import { Booking } from '../../models';
import { clockTime, dayLabel } from '../../shared/format';
import { matches } from '../../shared/list';
import { Alert } from '../../shared/ui/alert';
import { Avatar } from '../../shared/ui/avatar';
import { BookingStatusBadge } from '../../shared/ui/booking-status-badge';
import { PageHeader } from '../../shared/ui/page-header';
import { PaymentStatusBadge } from '../../shared/ui/payment-status-badge';
import { BookingService } from '../bookings/booking.service';

interface PatientSummary {
  id: number;
  fullName: string;
  username: string;
  tel: string | null;
  visitCount: number;
  lastVisit: string;
}

@Component({
  selector: 'app-patient-history',
  imports: [Alert, Avatar, BookingStatusBadge, PageHeader, PaymentStatusBadge, LucideArrowLeft, LucidePhone, LucideSearch],
  templateUrl: './patient-history.html',
})
export class PatientHistory implements OnInit {
  private readonly api = inject(BookingService);

  /** Deep-linked from a booking row's "View history" link, e.g. `?patientId=5`. */
  readonly patientId = input<string>();

  protected readonly dayLabel = dayLabel;
  protected readonly clockTime = clockTime;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);

  /** Every patient present in the currently-loaded bookings, most recent visit first. */
  protected readonly patients = computed<PatientSummary[]>(() => {
    const byId = new Map<number, PatientSummary>();
    for (const b of this.bookings()) {
      const existing = byId.get(b.patient.id);
      if (existing) {
        existing.visitCount++;
        if (b.slot.appointmentDate > existing.lastVisit) existing.lastVisit = b.slot.appointmentDate;
      } else {
        byId.set(b.patient.id, {
          id: b.patient.id,
          fullName: b.patient.fullName,
          username: b.patient.username,
          tel: b.patient.tel,
          visitCount: 1,
          lastVisit: b.slot.appointmentDate,
        });
      }
    }
    return [...byId.values()].sort((a, b) => b.lastVisit.localeCompare(a.lastVisit));
  });

  protected readonly filteredPatients = computed(() =>
    this.patients().filter((p) => matches(this.search(), p.fullName, p.username, p.tel)),
  );

  protected readonly selectedPatient = computed(() => this.patients().find((p) => p.id === this.selectedId()) ?? null);

  /** The selected patient's visits, most recent first. */
  protected readonly visits = computed(() => {
    const id = this.selectedId();
    return this.bookings()
      .filter((b) => b.patient.id === id)
      .sort((a, b) => `${b.slot.appointmentDate}${b.slot.startTime}`.localeCompare(`${a.slot.appointmentDate}${a.slot.startTime}`));
  });

  protected readonly stats = computed(() => {
    const visits = this.visits();
    const count = (...statuses: Booking['status'][]) => visits.filter((b) => statuses.includes(b.status)).length;
    return {
      total: visits.length,
      completed: count('completed'),
      noShow: count('no_show'),
      cancelled: count('cancelled'),
    };
  });

  ngOnInit(): void {
    const id = this.patientId();
    this.selectedId.set(id ? Number(id) : null);
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    const id = this.selectedId();
    this.api.list(id ? { patientId: id } : {}).subscribe({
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

  protected select(id: number): void {
    this.selectedId.set(id);
  }

  protected backToSearch(): void {
    this.selectedId.set(null);
    this.search.set('');
    this.load();
  }
}
