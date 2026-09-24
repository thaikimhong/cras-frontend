import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, forkJoin, map, of, startWith } from 'rxjs';
import { LucideCalendarPlus, LucideCircleCheck, LucideLoaderCircle } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { TimeSlot } from '../../../models';
import { clockTime, dayLabel, isoDate, minutesBetween } from '../../../shared/format';
import { Alert } from '../../../shared/ui/alert';
import { PageHeader } from '../../../shared/ui/page-header';
import { TimeSlotService } from '../../schedules/time-slot.service';
import { UserService } from '../../users/user.service';
import { BookingService } from '../booking.service';

const PATIENT_ROLE_ID = 4;

interface PatientOption {
  id: number;
  fullName: string;
  username: string;
  detail: string | null;
}

@Component({
  selector: 'app-booking-form',
  imports: [ReactiveFormsModule, RouterLink, Alert, PageHeader, LucideCalendarPlus, LucideCircleCheck, LucideLoaderCircle],
  templateUrl: './booking-form.html',
})
export class BookingForm implements OnInit {
  private readonly api = inject(BookingService);
  private readonly slotApi = inject(TimeSlotService);
  private readonly userApi = inject(UserService);
  private readonly router = inject(Router);
  private readonly role = inject(AuthService).user()?.role.name;

  /** `?slotId=` from Dashboard / Schedules "Book" links. */
  readonly slotId = input<string>();

  protected readonly isStaff = this.role === 'admin' || this.role === 'receptionist';
  /** Receptionists only see patients who have booked before (no access to /users). */
  protected readonly partialPatients = this.role === 'receptionist';
  protected readonly clockTime = clockTime;
  protected readonly dayLabel = dayLabel;
  protected readonly minutesBetween = minutesBetween;

  protected readonly form = inject(NonNullableFormBuilder).group({
    patientId: ['', this.isStaff ? Validators.required : []],
    doctorId: ['', Validators.required],
    date: ['', Validators.required],
    slotId: ['', Validators.required],
    complaintNotes: [''],
  });
  private readonly value = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  private readonly slots = signal<TimeSlot[]>([]);
  protected readonly patients = signal<PatientOption[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly doctors = computed(() => {
    const map = new Map<number, { id: number; fullName: string; count: number }>();
    for (const s of this.slots()) {
      const entry = map.get(s.doctor.id) ?? { id: s.doctor.id, fullName: s.doctor.fullName, count: 0 };
      entry.count++;
      map.set(s.doctor.id, entry);
    }
    return [...map.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
  });
  private readonly doctorSlots = computed(() => this.slots().filter((s) => String(s.doctor.id) === this.value().doctorId));
  protected readonly dates = computed(() => this.datesFor(this.value().doctorId ?? ''));
  protected readonly times = computed(() => this.doctorSlots().filter((s) => s.appointmentDate === this.value().date));
  protected readonly selected = computed(() => this.slots().find((s) => String(s.id) === this.value().slotId) ?? null);
  protected readonly selectedPatient = computed(() => this.patients().find((p) => String(p.id) === this.value().patientId) ?? null);

  ngOnInit(): void {
    // Dependent selects: changing the doctor picks their first open date, changing the date resets the slot.
    // (Use the emitted id: a control emits before its parent form, so `value()` is still stale here.)
    this.form.controls.doctorId.valueChanges.subscribe((doctorId) => {
      this.form.controls.date.setValue(this.datesFor(doctorId)[0] ?? '');
    });
    this.form.controls.date.valueChanges.subscribe(() => this.form.controls.slotId.setValue(''));

    forkJoin({
      slots: this.slotApi.list({ status: 'available', fromDate: isoDate() }),
      patients: this.isStaff ? this.loadPatients() : of([]),
    }).subscribe({
      next: ({ slots, patients }) => {
        this.slots.set(slots);
        this.patients.set(patients);
        this.prefillSlot();
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Admin: active patient accounts. Receptionist: patients from existing bookings. */
  private loadPatients(): Observable<PatientOption[]> {
    const byName = (a: PatientOption, b: PatientOption) => a.fullName.localeCompare(b.fullName);
    if (this.role === 'admin') {
      return this.userApi.list({ page: 1, limit: 100, roleId: PATIENT_ROLE_ID, isActive: true }).pipe(
        map((res) =>
          res.data
            .map((u) => ({ id: u.id, fullName: u.fullName, username: u.username, detail: u.tel ?? u.email }))
            .sort(byName),
        ),
      );
    }
    return this.api.list().pipe(
      map((bookings) => {
        const unique = new Map(bookings.map((b) => [b.patient.id, { ...b.patient, detail: null }]));
        return [...unique.values()].sort(byName);
      }),
    );
  }

  /** Select doctor → date → time for a `?slotId=` link, if that slot is still open. */
  private prefillSlot(): void {
    const slot = this.slots().find((s) => String(s.id) === this.slotId());
    if (!slot) return;
    this.form.controls.doctorId.setValue(String(slot.doctor.id));
    this.form.controls.date.setValue(slot.appointmentDate);
    this.form.controls.slotId.setValue(String(slot.id));
  }

  private datesFor(doctorId: string): string[] {
    const dates = this.slots()
      .filter((s) => String(s.doctor.id) === doctorId)
      .map((s) => s.appointmentDate);
    return [...new Set(dates)].sort();
  }

  protected invalid(field: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const notes = v.complaintNotes.trim();
    this.saving.set(true);
    this.saveError.set(null);
    this.api
      .create({
        slotId: Number(v.slotId),
        ...(this.isStaff ? { patientId: Number(v.patientId) } : {}),
        ...(notes ? { complaintNotes: notes } : {}),
      })
      .subscribe({
        // `?q=` makes the list search all dates for the new booking instead of opening on today.
        next: (booking) =>
          this.router.navigate(['/bookings'], {
            queryParams: { q: booking.id },
            state: {
              flash: `Booking #${booking.id} confirmed${this.isStaff ? ` for ${booking.patient.fullName}` : ''} with ${booking.slot.doctor.fullName} on ${dayLabel(booking.slot.appointmentDate)} at ${clockTime(booking.slot.startTime)}.`,
            },
          }),
        error: (err: unknown) => {
          this.saveError.set(apiErrorMessage(err));
          this.saving.set(false);
        },
      });
  }
}
