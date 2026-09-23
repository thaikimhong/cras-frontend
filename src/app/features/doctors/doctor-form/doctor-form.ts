import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LucideLoaderCircle, LucideStethoscope } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Branch, Department, Doctor } from '../../../models';
import { optionalFields } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { PageHeader } from '../../../shared/ui/page-header';
import { BranchService } from '../../branches/branch.service';
import { DepartmentService } from '../../departments/department.service';
import { CreateDoctorPayload, DoctorService, UpdateDoctorPayload } from '../doctor.service';

const OPTIONAL = ['email', 'tel', 'gender', 'dateOfBirth', 'specialization', 'description'] as const;

/** Password + confirmation must match (create only). */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

/**
 * Create (`/doctors/new`) and edit (`/doctors/:id/edit`). Mirrors
 * CreateDoctorDto / UpdateDoctorDto: username + password only on create;
 * branch and department are always required for a doctor.
 */
@Component({
  selector: 'app-doctor-form',
  imports: [ReactiveFormsModule, RouterLink, Alert, PageHeader, LucideLoaderCircle, LucideStethoscope],
  templateUrl: './doctor-form.html',
})
export class DoctorForm implements OnInit {
  private readonly api = inject(DoctorService);
  private readonly branchApi = inject(BranchService);
  private readonly departmentApi = inject(DepartmentService);
  private readonly router = inject(Router);

  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(100)]],
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      email: ['', [Validators.email, Validators.maxLength(100)]],
      tel: ['', Validators.maxLength(20)],
      specialization: ['', Validators.maxLength(100)],
      departmentId: ['', Validators.required],
      branchId: ['', Validators.required],
      gender: [''],
      dateOfBirth: [''],
      description: [''],
    },
    { validators: passwordsMatch },
  );

  protected readonly branches = signal<Branch[]>([]);
  protected readonly departments = signal<Department[]>([]);
  protected readonly original = signal<Doctor | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.id();
    if (id !== undefined) {
      // Username and password can't be changed through /doctors.
      for (const name of ['username', 'password', 'confirmPassword'] as const) this.form.controls[name].disable();
    }

    forkJoin({
      branches: this.branchApi.list(),
      departments: this.departmentApi.list(),
      ...(id !== undefined ? { doctor: this.api.get(Number(id)) } : {}),
    }).subscribe({
      next: ({ branches, departments, doctor }) => {
        this.branches.set(branches);
        this.departments.set(departments);
        if (doctor) {
          this.original.set(doctor);
          this.form.patchValue({
            fullName: doctor.fullName,
            username: doctor.username,
            email: doctor.email ?? '',
            tel: doctor.tel ?? '',
            specialization: doctor.specialization ?? '',
            departmentId: String(doctor.department.id),
            branchId: String(doctor.branch.id),
            gender: doctor.gender ?? '',
            dateOfBirth: doctor.dateOfBirth ?? '',
            description: doctor.description ?? '',
          });
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected invalid(field: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || c.dirty);
  }

  protected readonly mismatch = () =>
    this.form.hasError('mismatch') && this.form.controls.confirmPassword.touched;

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const original = this.original();
    const v = this.form.getRawValue();
    const common = {
      fullName: v.fullName.trim(),
      branchId: Number(v.branchId),
      departmentId: Number(v.departmentId),
    };

    this.saving.set(true);
    this.saveError.set(null);
    const request = original
      ? this.api.update(original.id, { ...common, ...optionalFields(v, OPTIONAL, true) } as UpdateDoctorPayload)
      : this.api.create({
          ...common,
          username: v.username.trim(),
          password: v.password,
          ...optionalFields(v, OPTIONAL, false),
        } as CreateDoctorPayload);

    request.subscribe({
      next: (doctor) =>
        this.router.navigateByUrl('/doctors', {
          state: { flash: `Doctor "${doctor.fullName}" ${original ? 'updated' : 'created'}.` },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
