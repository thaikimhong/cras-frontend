import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { LucideLayers, LucidePlus, LucideRefreshCw, LucideSearch, LucideStethoscope } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Department, Doctor } from '../../../models';
import { injectFlash } from '../../../shared/flash';
import { clientPaging, matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { DoctorService } from '../../doctors/doctor.service';
import { DoctorTabs } from '../../doctors/doctor-tabs';
import { DepartmentService, departmentCode } from '../department.service';

@Component({
  selector: 'app-department-list',
  imports: [
    RouterLink,
    Alert,
    Avatar,
    Dialog,
    DoctorTabs,
    PageHeader,
    Pagination,
    LucideLayers,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideStethoscope,
  ],
  templateUrl: './department-list.html',
})
export class DepartmentList {
  private readonly api = inject(DepartmentService);
  private readonly doctorApi = inject(DoctorService);
  protected readonly code = departmentCode;

  protected readonly departments = signal<Department[]>([]);
  /** Only feeds the physician counts; the list still shows if it fails. */
  private readonly doctors = signal<Doctor[] | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly flash = injectFlash();
  protected readonly search = signal('');
  protected readonly viewing = signal<Department | null>(null);

  protected readonly filtered = computed(() =>
    this.departments().filter((d) => matches(this.search(), d.name, d.description, departmentCode(d.id))),
  );
  protected readonly paging = clientPaging(this.filtered);

  protected readonly doctorsByDepartment = computed(() => {
    const doctors = this.doctors();
    if (!doctors) return null;
    const map = new Map<number, Doctor[]>();
    for (const d of doctors) map.set(d.department.id, [...(map.get(d.department.id) ?? []), d]);
    return map;
  });

  protected readonly totalPhysicians = computed(() => this.doctors()?.length ?? null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      departments: this.api.list(),
      doctors: this.doctorApi.list().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ departments, doctors }) => {
        this.departments.set(departments);
        this.doctors.set(doctors);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.paging.reset();
  }

  protected doctorCount(id: number): number | string {
    const map = this.doctorsByDepartment();
    return map ? (map.get(id)?.length ?? 0) : '—';
  }
}
