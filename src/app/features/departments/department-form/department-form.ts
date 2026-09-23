import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideInfo, LucideLayers, LucideLoaderCircle } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Department } from '../../../models';
import { optionalFields } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { PageHeader } from '../../../shared/ui/page-header';
import { DepartmentService, departmentCode } from '../department.service';

const LIST_URL = '/doctors/departments';

/** Create (`/doctors/departments/new`) and edit (`/doctors/departments/:id/edit`). Mirrors Create/UpdateDepartmentDto. */
@Component({
  selector: 'app-department-form',
  imports: [ReactiveFormsModule, RouterLink, Alert, PageHeader, LucideInfo, LucideLayers, LucideLoaderCircle],
  templateUrl: './department-form.html',
})
export class DepartmentForm implements OnInit {
  private readonly api = inject(DepartmentService);
  private readonly router = inject(Router);

  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly listUrl = LIST_URL;
  protected readonly code = departmentCode;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: [''],
  });

  protected readonly original = signal<Department | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.id();
    if (id === undefined) return;
    this.loading.set(true);
    this.api.get(Number(id)).subscribe({
      next: (dept) => {
        this.original.set(dept);
        this.form.setValue({ name: dept.name, description: dept.description ?? '' });
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected invalid(field: 'name'): boolean {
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
    const body = { name: v.name.trim(), ...optionalFields(v, ['description'], !!original) };

    this.saving.set(true);
    this.saveError.set(null);
    (original ? this.api.update(original.id, body) : this.api.create(body)).subscribe({
      next: (dept) =>
        this.router.navigateByUrl(LIST_URL, {
          state: { flash: `Department "${dept.name}" ${original ? 'updated' : 'created'}.` },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
