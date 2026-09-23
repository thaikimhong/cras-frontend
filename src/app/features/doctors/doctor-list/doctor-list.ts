import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  LucideLayers,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideStethoscope,
  LucideUserCheck,
  LucideUserX,
} from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Department, Doctor } from '../../../models';
import { injectFlash } from '../../../shared/flash';
import { clientPaging, matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { DepartmentService } from '../../departments/department.service';
import { DoctorService } from '../doctor.service';
import { DoctorTabs } from '../doctor-tabs';

type StatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-doctor-list',
  imports: [
    RouterLink,
    Alert,
    Avatar,
    Dialog,
    DoctorTabs,
    PageHeader,
    Pagination,
    StatusBadge,
    LucideLayers,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideStethoscope,
    LucideUserCheck,
    LucideUserX,
  ],
  templateUrl: './doctor-list.html',
})
export class DoctorList {
  private readonly api = inject(DoctorService);
  private readonly departmentApi = inject(DepartmentService);

  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly departments = signal<Department[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly flash = injectFlash();

  protected readonly search = signal('');
  protected readonly departmentFilter = signal<number | null>(null);
  protected readonly branchFilter = signal<number | null>(null);
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly viewing = signal<Doctor | null>(null);
  /** Doctor awaiting activate/deactivate confirmation. */
  protected readonly confirming = signal<Doctor | null>(null);
  protected readonly togglingId = signal<number | null>(null);

  /** Branch options come from the doctors themselves (GET /doctors embeds them). */
  protected readonly branches = computed(() => {
    const map = new Map(this.doctors().map((d) => [d.branch.id, d.branch]));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  });

  protected readonly activeCount = computed(() => this.doctors().filter((d) => d.isActive).length);

  protected readonly filtered = computed(() => {
    const dept = this.departmentFilter();
    const branch = this.branchFilter();
    const status = this.statusFilter();
    return this.doctors().filter(
      (d) =>
        (dept === null || d.department.id === dept) &&
        (branch === null || d.branch.id === branch) &&
        (status === 'all' || d.isActive === (status === 'active')) &&
        matches(this.search(), d.fullName, d.username, d.specialization, d.email, d.tel),
    );
  });
  protected readonly paging = clientPaging(this.filtered);

  protected readonly hasFilters = computed(
    () => !!this.search() || this.departmentFilter() !== null || this.branchFilter() !== null || this.statusFilter() !== 'all',
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({ doctors: this.api.list(), departments: this.departmentApi.list() }).subscribe({
      next: ({ doctors, departments }) => {
        this.doctors.set(doctors);
        this.departments.set(departments);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected setFilter<T>(target: { set(v: T): void }, value: T): void {
    target.set(value);
    this.paging.reset();
  }

  protected resetFilters(): void {
    this.search.set('');
    this.departmentFilter.set(null);
    this.branchFilter.set(null);
    this.statusFilter.set('all');
    this.paging.reset();
  }

  protected toNumberOrNull(value: string): number | null {
    return value === '' ? null : Number(value);
  }

  /** PUT /doctors/:id/status — confirmed first, then the row is replaced with the response. */
  protected toggleStatus(doctor: Doctor): void {
    this.confirming.set(null);
    this.togglingId.set(doctor.id);
    this.actionError.set(null);
    this.api.setStatus(doctor.id, !doctor.isActive).subscribe({
      next: (updated) => {
        this.doctors.update((list) => list.map((d) => (d.id === updated.id ? updated : d)));
        this.togglingId.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(`${doctor.fullName}: ${apiErrorMessage(err)}`);
        this.togglingId.set(null);
      },
    });
  }
}
