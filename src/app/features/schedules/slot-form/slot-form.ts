import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, debounceTime, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { LucideCalendarClock, LucideCircleCheck, LucideLoaderCircle, LucideLock, LucideTriangleAlert } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Booking, TimeSlot } from '../../../models';
import { isoDate, shortTime } from '../../../shared/format';
import { Alert } from '../../../shared/ui/alert';
import { PageHeader } from '../../../shared/ui/page-header';
import { BookingService } from '../../bookings/booking.service';
import { DoctorService } from '../../doctors/doctor.service';
import { RoomService } from '../../rooms/room.service';
import { TimeSlotPayload, TimeSlotService, overlaps, toMinutes } from '../time-slot.service';

interface DoctorOption {
  id: number;
  label: string;
  branchId: number | null;
  active: boolean;
}

interface RoomOption {
  id: number;
  label: string;
  branchId: number;
}

type Check =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ok' }
  | { state: 'conflict'; messages: string[] }
  | { state: 'error'; message: string };

@Component({
  selector: 'app-slot-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Alert,
    PageHeader,
    LucideCalendarClock,
    LucideCircleCheck,
    LucideLoaderCircle,
    LucideLock,
    LucideTriangleAlert,
  ],
  templateUrl: './slot-form.html',
})
export class SlotForm implements OnInit {
  private readonly api = inject(TimeSlotService);
  private readonly doctorApi = inject(DoctorService);
  private readonly roomApi = inject(RoomService);
  private readonly bookingApi = inject(BookingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input<string>();
  readonly date = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);

  protected readonly form = inject(NonNullableFormBuilder).group({
    doctorId: ['', Validators.required],
    roomId: ['', Validators.required],
    appointmentDate: ['', Validators.required],
    startTime: ['', Validators.required],
    endTime: ['', Validators.required],
    description: [''],
  });
  private readonly value = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  protected readonly doctors = signal<DoctorOption[]>([]);
  protected readonly rooms = signal<RoomOption[]>([]);
  protected readonly original = signal<TimeSlot | null>(null);
  protected readonly locked = signal(false);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly check = signal<Check>({ state: 'idle' });

  protected readonly selectedDoctor = computed(() => this.doctors().find((d) => String(d.id) === this.value().doctorId));
  protected readonly roomOptions = computed(() => {
    const branchId = this.selectedDoctor()?.branchId;
    return branchId ? this.rooms().filter((r) => r.branchId === branchId) : this.rooms();
  });
  protected readonly duration = computed(() => {
    const { startTime, endTime } = this.value();
    if (!startTime || !endTime) return null;
    return toMinutes(endTime) - toMinutes(startTime);
  });

  ngOnInit(): void {
    const id = this.id();
    this.form.controls.appointmentDate.setValue(this.date() || isoDate());

    forkJoin({
      options: this.loadOptions(),
      slot: id !== undefined ? this.api.get(Number(id)) : of(null),
    })
      .pipe(
        switchMap(({ options, slot }) =>
          (slot ? this.bookingApi.list({ appointmentDate: slot.appointmentDate }) : of([] as Booking[])).pipe(
            catchError(() => of([] as Booking[])),
            map((bookings) => ({ options, slot, hasBooking: !!slot && bookings.some((b) => b.slot.id === slot.id) })),
          ),
        ),
      )
      .subscribe({
        next: ({ options, slot, hasBooking }) => {
          this.doctors.set(options.doctors);
          this.rooms.set(options.rooms);
          if (slot) {
            this.original.set(slot);
            if (!options.doctors.some((d) => d.id === slot.doctor.id)) {
              this.doctors.update((list) => [...list, { id: slot.doctor.id, label: slot.doctor.fullName, branchId: slot.room.branchId, active: true }]);
            }
            if (!options.rooms.some((r) => r.id === slot.room.id)) {
              this.rooms.update((list) => [...list, { id: slot.room.id, label: slot.room.roomNumber, branchId: slot.room.branchId }]);
            }
            this.form.setValue({
              doctorId: String(slot.doctor.id),
              roomId: String(slot.room.id),
              appointmentDate: slot.appointmentDate,
              startTime: shortTime(slot.startTime),
              endTime: shortTime(slot.endTime),
              description: slot.description ?? '',
            });
            if (hasBooking || slot.status !== 'available') {
              this.locked.set(true);
              for (const name of ['doctorId', 'roomId', 'appointmentDate', 'startTime', 'endTime'] as const) {
                this.form.controls[name].disable();
              }
            }
          }
          this.loading.set(false);
          this.watchConflicts();
        },
        error: (err: unknown) => {
          this.loadError.set(apiErrorMessage(err));
          this.loading.set(false);
        },
      });
  }

  /**
   * GET /doctors and GET /rooms now allow both admin and receptionist — the
   * only two roles that can reach this route (see roleGuard on /schedules/new
   * in app.routes.ts) — so both always get the real, full lists.
   */
  private loadOptions(): Observable<{ doctors: DoctorOption[]; rooms: RoomOption[] }> {
    return forkJoin({ doctors: this.doctorApi.list(), rooms: this.roomApi.list() }).pipe(
      map(({ doctors, rooms }) => ({
        doctors: doctors
          .filter((d) => d.isActive)
          .map((d) => ({
            id: d.id,
            label: `${d.fullName} — ${d.specialization || d.department.name}`,
            branchId: d.branch.id,
            active: d.isActive,
          })),
        rooms: rooms.map((r) => ({ id: r.id, label: `${r.roomNumber} (${r.branch.name})`, branchId: r.branch.id })),
      })),
    );
  }

  private watchConflicts(): void {
    this.form.valueChanges
      .pipe(
        startWith(null),
        debounceTime(300),
        map(() => this.form.getRawValue()),
        switchMap((v) => {
          if (this.locked()) return of<Check>({ state: 'idle' });
          if (!v.doctorId || !v.roomId || !v.appointmentDate || !v.startTime || !v.endTime) return of<Check>({ state: 'idle' });
          if (toMinutes(v.startTime) >= toMinutes(v.endTime)) {
            return of<Check>({ state: 'conflict', messages: ['Start time must be before end time.'] });
          }
          this.check.set({ state: 'checking' });
          const self = this.original()?.id;
          const range = { startTime: v.startTime, endTime: v.endTime };
          return forkJoin({
            doctorSlots: this.api.list({ doctorId: Number(v.doctorId), appointmentDate: v.appointmentDate }),
            roomSlots: this.api.list({ roomId: Number(v.roomId), appointmentDate: v.appointmentDate }),
          }).pipe(
            map(({ doctorSlots, roomSlots }): Check => {
              const messages: string[] = [];
              const doctor = this.doctors().find((d) => String(d.id) === v.doctorId);
              const room = this.rooms().find((r) => String(r.id) === v.roomId);
              if (doctor?.branchId && room && doctor.branchId !== room.branchId) {
                messages.push('Doctor and room must belong to the same branch.');
              }
              for (const s of doctorSlots.filter((s) => s.id !== self && overlaps(s, range))) {
                messages.push(`${s.doctor.fullName} already has ${shortTime(s.startTime)}–${shortTime(s.endTime)} (${s.room.roomNumber}).`);
              }
              for (const s of roomSlots.filter((s) => s.id !== self && overlaps(s, range))) {
                messages.push(`${s.room.roomNumber} is already used ${shortTime(s.startTime)}–${shortTime(s.endTime)} (${s.doctor.fullName}).`);
              }
              return messages.length ? { state: 'conflict', messages } : { state: 'ok' };
            }),
            catchError((err: unknown) => of<Check>({ state: 'error', message: apiErrorMessage(err) })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((check) => this.check.set(check));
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
    const original = this.original();
    const v = this.form.getRawValue();
    const description = v.description.trim();
    const body: TimeSlotPayload = this.locked()
      ?
        { description: description || null }
      : {
          doctorId: Number(v.doctorId),
          roomId: Number(v.roomId),
          appointmentDate: v.appointmentDate,
          startTime: v.startTime,
          endTime: v.endTime,
          ...(description ? { description } : original ? { description: null } : {}),
        };

    this.saving.set(true);
    this.saveError.set(null);
    (original ? this.api.update(original.id, body) : this.api.create(body)).subscribe({
      next: (slot) =>
        this.router.navigate(['/schedules'], {
          queryParams: {},
          state: {
            flash: `Slot ${shortTime(slot.startTime)}–${shortTime(slot.endTime)} on ${slot.appointmentDate} with ${slot.doctor.fullName} ${original ? 'updated' : 'created'}.`,
            date: slot.appointmentDate,
          },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
