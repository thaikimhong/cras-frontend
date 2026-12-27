import { KeyValuePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import {
  LucideCalendarRange,
  LucideChartColumn,
  LucideDownload,
  LucideFileSpreadsheet,
  LucidePlay,
  LucideSearch,
  LucideStethoscope,
  LucideUserX,
} from '@lucide/angular';
import { apiErrorMessage } from '../../core/api/api';
import { AuthService } from '../../core/auth/auth.service';
import {
  Department,
  DepartmentReportRow,
  Doctor,
  DoctorReportRow,
  NoShowReport,
  OccupancyReport,
  ReportFilters,
  StatusSummaryReport,
  TrendGroupBy,
  TrendPoint,
} from '../../models';
import { downloadCsv } from '../../shared/csv';
import { isoDate } from '../../shared/format';
import { matches } from '../../shared/list';
import { Alert } from '../../shared/ui/alert';
import { Avatar } from '../../shared/ui/avatar';
import { BookingStatusBadge } from '../../shared/ui/booking-status-badge';
import { PageHeader } from '../../shared/ui/page-header';
import { DepartmentService } from '../departments/department.service';
import { DoctorService } from '../doctors/doctor.service';
import { ReportService } from './report.service';
import { TrendChart } from './trend-chart';

type ReportKey = 'occupancy' | 'no-show' | 'trend' | 'status-summary' | 'doctors' | 'departments';

interface CatalogEntry {
  key: ReportKey;
  code: string;
  name: string;
  category: string;
  endpoint: string;
}

/** The six reports the API can compute. */
const CATALOG: CatalogEntry[] = [
  { key: 'occupancy', code: 'REP-01', name: 'Slot Occupancy Rate', category: 'Operational · Scheduling', endpoint: '/reports/occupancy' },
  { key: 'no-show', code: 'REP-02', name: 'No-Show Rate', category: 'Clinical · Attendance', endpoint: '/reports/no-show' },
  { key: 'trend', code: 'REP-03', name: 'Appointment Volume Trend', category: 'Operational · Demand', endpoint: '/reports/appointments/trend' },
  { key: 'doctors', code: 'REP-04', name: 'Doctor Utilization', category: 'Clinical · Staffing', endpoint: '/reports/doctors' },
  { key: 'status-summary', code: 'REP-05', name: 'Appointment Status Summary', category: 'Clinical · Attendance', endpoint: '/reports/appointments/status-summary' },
  { key: 'departments', code: 'REP-06', name: 'Department Workload', category: 'Operational · Departments', endpoint: '/reports/departments' },
];

const GROUP_BY_OPTIONS: { value: TrendGroupBy; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

function firstOfMonth(): string {
  return `${isoDate().slice(0, 8)}01`;
}

/**
 * Reports & Insights (admin). Runs the four live /reports endpoints for one
 * set of filters; each catalog row can be viewed below and exported as CSV.
 */
@Component({
  selector: 'app-reports',
  imports: [
    KeyValuePipe,
    Alert,
    Avatar,
    BookingStatusBadge,
    PageHeader,
    TrendChart,
    LucideCalendarRange,
    LucideChartColumn,
    LucideDownload,
    LucideFileSpreadsheet,
    LucidePlay,
    LucideSearch,
    LucideStethoscope,
    LucideUserX,
  ],
  templateUrl: './reports.html',
})
export class Reports {
  private readonly api = inject(ReportService);
  private readonly departmentApi = inject(DepartmentService);
  private readonly doctorApi = inject(DoctorService);
  protected readonly userName = inject(AuthService).user()?.fullName ?? 'You';

  protected readonly groupByOptions = GROUP_BY_OPTIONS;

  // Filters (applied on "Run Reports").
  protected readonly fromDate = signal(firstOfMonth());
  protected readonly toDate = signal(isoDate());
  protected readonly departmentId = signal<number | null>(null);
  protected readonly doctorId = signal<number | null>(null);
  protected readonly groupBy = signal<TrendGroupBy>('daily');
  protected readonly search = signal('');

  protected readonly departments = signal<Department[]>([]);
  protected readonly doctors = signal<Doctor[]>([]);

  // Results of the last run.
  protected readonly occupancy = signal<OccupancyReport | null>(null);
  protected readonly noShow = signal<NoShowReport | null>(null);
  protected readonly trend = signal<TrendPoint[] | null>(null);
  protected readonly statusSummary = signal<StatusSummaryReport | null>(null);
  protected readonly doctorRows = signal<DoctorReportRow[] | null>(null);
  protected readonly departmentRows = signal<DepartmentReportRow[] | null>(null);
  /** Filters the current results were produced with (shown in the result header and CSV name). */
  protected readonly ranWith = signal<ReportFilters | null>(null);
  protected readonly generatedAt = signal<Date | null>(null);

  protected readonly loading = signal(false);
  protected readonly trendLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly selected = signal<ReportKey>('trend');
  protected readonly showTrendTable = signal(false);

  protected readonly catalog = computed(() => CATALOG.filter((r) => matches(this.search(), r.code, r.name, r.category)));
  protected readonly selectedEntry = computed(() => CATALOG.find((r) => r.key === this.selected())!);
  protected readonly rangeInvalid = computed(() => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate());
  protected readonly trendTotal = computed(() => (this.trend() ?? []).reduce((sum, p) => sum + p.appointments, 0));
  protected readonly filterLabel = computed(() => {
    const f = this.ranWith();
    if (!f) return '';
    const parts = [`${f.fromDate ?? '…'} → ${f.toDate ?? '…'}`];
    if (f.departmentId) parts.push(this.departments().find((d) => d.id === f.departmentId)?.name ?? `Department #${f.departmentId}`);
    if (f.doctorId) parts.push(this.doctors().find((d) => d.id === f.doctorId)?.fullName ?? `Doctor #${f.doctorId}`);
    return parts.join(' · ');
  });

  constructor() {
    forkJoin({
      departments: this.departmentApi.list().pipe(catchError(() => of([] as Department[]))),
      doctors: this.doctorApi.list().pipe(catchError(() => of([] as Doctor[]))),
    }).subscribe(({ departments, doctors }) => {
      this.departments.set(departments);
      this.doctors.set(doctors);
    });
    this.run();
  }

  private filters(): ReportFilters {
    return {
      fromDate: this.fromDate() || undefined,
      toDate: this.toDate() || undefined,
      departmentId: this.departmentId() ?? undefined,
      doctorId: this.doctorId() ?? undefined,
    };
  }

  /** Runs all six reports with the current filters. */
  protected run(): void {
    if (this.rangeInvalid()) return;
    const filters = this.filters();
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      occupancy: this.api.occupancy(filters),
      noShow: this.api.noShow(filters),
      trend: this.api.trend(filters, this.groupBy()),
      statusSummary: this.api.statusSummary(filters),
      doctors: this.api.doctors(filters),
      departments: this.api.departments(filters),
    }).subscribe({
      next: (r) => {
        this.occupancy.set(r.occupancy);
        this.noShow.set(r.noShow);
        this.trend.set(r.trend);
        this.statusSummary.set(r.statusSummary);
        this.doctorRows.set(r.doctors);
        this.departmentRows.set(r.departments);
        this.ranWith.set(filters);
        this.generatedAt.set(new Date());
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Re-groups only the trend report, keeping the other results. */
  protected setGroupBy(value: TrendGroupBy): void {
    this.groupBy.set(value);
    const filters = this.ranWith();
    if (!filters) return;
    this.trendLoading.set(true);
    this.api.trend(filters, value).subscribe({
      next: (points) => {
        this.trend.set(points);
        this.trendLoading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.trendLoading.set(false);
      },
    });
  }

  protected reset(): void {
    this.fromDate.set(firstOfMonth());
    this.toDate.set(isoDate());
    this.departmentId.set(null);
    this.doctorId.set(null);
    this.search.set('');
    this.run();
  }

  protected toNumberOrNull(value: string): number | null {
    return value === '' ? null : Number(value);
  }

  protected hasResult(key: ReportKey): boolean {
    switch (key) {
      case 'occupancy':
        return this.occupancy() !== null;
      case 'no-show':
        return this.noShow() !== null;
      case 'trend':
        return this.trend() !== null;
      case 'status-summary':
        return this.statusSummary() !== null;
      case 'doctors':
        return this.doctorRows() !== null;
      case 'departments':
        return this.departmentRows() !== null;
    }
  }

  protected generatedTime(): string {
    return this.generatedAt()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) ?? '—';
  }

  protected exportCsv(key: ReportKey): void {
    const f = this.ranWith();
    const range = `${f?.fromDate ?? 'all'}_${f?.toDate ?? 'all'}`;
    switch (key) {
      case 'occupancy': {
        const r = this.occupancy()!;
        downloadCsv(`occupancy_${range}.csv`, ['Total slots', 'Occupied slots', 'Available slots', 'Occupancy rate (%)'], [
          [r.totalSlots, r.occupiedSlots, r.availableSlots, r.occupancyRate],
        ]);
        break;
      }
      case 'no-show': {
        const r = this.noShow()!;
        downloadCsv(`no-show_${range}.csv`, ['Total appointments', 'No-show appointments', 'No-show rate (%)'], [
          [r.totalAppointments, r.noShowAppointments, r.noShowRate],
        ]);
        break;
      }
      case 'trend':
        downloadCsv(`appointment-trend-${this.groupBy()}_${range}.csv`, ['Period', 'Appointments'], this.trend()!.map((p) => [p.period, p.appointments]));
        break;
      case 'status-summary': {
        const r = this.statusSummary()!;
        downloadCsv(
          `appointment-status-summary_${range}.csv`,
          ['Status', 'Count'],
          Object.entries(r.byStatus).map(([status, count]) => [status, count]),
        );
        break;
      }
      case 'doctors':
        downloadCsv(
          `doctor-utilization_${range}.csv`,
          ['Doctor', 'Department', 'Total slots', 'Booked slots', 'Total appointments', 'Completed', 'Cancelled', 'No-shows', 'Occupancy rate (%)'],
          this.doctorRows()!.map((r) => [
            r.doctor.fullName,
            r.department?.name ?? '',
            r.totalSlots,
            r.bookedSlots,
            r.totalAppointments,
            r.completedAppointments,
            r.cancelledAppointments,
            r.noShows,
            r.occupancyRate,
          ]),
        );
        break;
      case 'departments':
        downloadCsv(
          `department-workload_${range}.csv`,
          ['Department', 'Total slots', 'Booked slots', 'Total appointments', 'Completed', 'Cancelled', 'No-shows', 'Occupancy rate (%)'],
          this.departmentRows()!.map((r) => [
            r.department.name,
            r.totalSlots,
            r.bookedSlots,
            r.totalAppointments,
            r.completedAppointments,
            r.cancelledAppointments,
            r.noShows,
            r.occupancyRate,
          ]),
        );
        break;
    }
  }
}
