import { LowerCasePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LucideLoaderCircle, LucideShieldCheck, LucideUserRound } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Branch, Department, RoleName, User } from '../../../models';
import { optionalFields } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { PageHeader } from '../../../shared/ui/page-header';
import { BranchService } from '../../branches/branch.service';
import { DepartmentService } from '../../departments/department.service';
import {
  CreateUserPayload,
  ROLES,
  ROLE_ASSIGNMENT,
  ROLE_LABELS,
  UpdateUserPayload,
  UserService,
} from '../user.service';

const OPTIONAL = ['email', 'tel', 'gender', 'dateOfBirth', 'specialization', 'description'] as const;
/**
 * GET /users doesn't return `description` (SafeUser omits it), so the edit form
 * can't show it — and must never send it, or it would wipe the stored value.
 */
const OPTIONAL_ON_UPDATE = ['email', 'tel', 'gender', 'dateOfBirth', 'specialization'] as const;

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return (password || confirm) && password !== confirm ? { mismatch: true } : null;
}

/**
 * Create (`/users/new`) and edit (`/users/:id/edit`). Mirrors CreateUserDto /
 * UpdateUserDto, and applies the API's role rules to branch/department up front.
 */
@Component({
  selector: 'app-user-form',
  imports: [
    LowerCasePipe,
    ReactiveFormsModule,
    RouterLink,
    Alert,
    PageHeader,
    LucideLoaderCircle,
    LucideShieldCheck,
    LucideUserRound,
  ],
  templateUrl: './user-form.html',
})
export class UserForm implements OnInit {
  private readonly api = inject(UserService);
  private readonly branchApi = inject(BranchService);
  private readonly departmentApi = inject(DepartmentService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly roles = ROLES;
  protected readonly roleLabels = ROLE_LABELS;

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(100)]],
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      email: ['', [Validators.email, Validators.maxLength(100)]],
      tel: ['', Validators.maxLength(20)],
      roleId: ['', Validators.required],
      branchId: [{ value: '', disabled: true }],
      departmentId: [{ value: '', disabled: true }],
      specialization: ['', Validators.maxLength(100)],
      gender: [''],
      dateOfBirth: [''],
      description: [''],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: [''],
    },
    { validators: passwordsMatch },
  );

  private readonly roleIdValue = toSignal(this.form.controls.roleId.valueChanges, { initialValue: '' });
  protected readonly roleName = computed<RoleName | null>(
    () => ROLES.find((r) => String(r.id) === this.roleIdValue())?.name ?? null,
  );
  protected readonly rules = computed(() => {
    const role = this.roleName();
    return role ? ROLE_ASSIGNMENT[role] : null;
  });

  protected readonly branches = signal<Branch[]>([]);
  protected readonly departments = signal<Department[]>([]);
  protected readonly original = signal<User | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.id();
    if (id !== undefined) {
      this.form.controls.username.disable();
      // On edit the password is an optional reset.
      this.form.controls.password.setValidators(Validators.minLength(6));
      this.form.controls.password.updateValueAndValidity();
    }

    this.form.controls.roleId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((roleId) => this.applyRoleRules(roleId));

    forkJoin({
      branches: this.branchApi.list(),
      departments: this.departmentApi.list(),
      ...(id !== undefined ? { user: this.api.get(Number(id)) } : {}),
    }).subscribe({
      next: ({ branches, departments, user }) => {
        this.branches.set(branches);
        this.departments.set(departments);
        if (user) {
          this.original.set(user);
          this.form.controls.roleId.setValue(String(user.role.id));
          this.form.patchValue({
            fullName: user.fullName,
            username: user.username,
            email: user.email ?? '',
            tel: user.tel ?? '',
            branchId: user.branch ? String(user.branch.id) : '',
            departmentId: user.department ? String(user.department.id) : '',
            specialization: user.specialization ?? '',
            gender: user.gender ?? '',
            dateOfBirth: user.dateOfBirth ?? '',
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

  /** Enable + require, or disable + clear, branch/department to match the API's role rules. */
  private applyRoleRules(roleId: string): void {
    const role = ROLES.find((r) => String(r.id) === roleId);
    const rules = role ? ROLE_ASSIGNMENT[role.name] : null;
    for (const field of ['branchId', 'departmentId'] as const) {
      const control = this.form.controls[field];
      const rule = rules?.[field === 'branchId' ? 'branch' : 'department'];
      if (rule === 'required') {
        control.setValidators(Validators.required);
        control.enable({ emitEvent: false });
      } else {
        control.clearValidators();
        control.setValue('', { emitEvent: false });
        control.disable({ emitEvent: false });
      }
      control.updateValueAndValidity({ emitEvent: false });
    }
  }

  protected invalid(field: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || c.dirty);
  }

  protected mismatch(): boolean {
    return this.form.hasError('mismatch') && this.form.controls.confirmPassword.touched;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const original = this.original();
    const v = this.form.getRawValue();
    const rules = this.rules();
    const assignment = {
      branchId: rules?.branch === 'required' ? Number(v.branchId) : null,
      departmentId: rules?.department === 'required' ? Number(v.departmentId) : null,
    };
    const common = { fullName: v.fullName.trim(), roleId: Number(v.roleId), ...assignment };

    this.saving.set(true);
    this.saveError.set(null);
    const request = original
      ? this.api.update(original.id, {
          ...common,
          ...optionalFields(v, OPTIONAL_ON_UPDATE, true),
          ...(v.password ? { password: v.password } : {}),
        } as UpdateUserPayload)
      : this.api.create({
          ...common,
          username: v.username.trim(),
          password: v.password,
          ...optionalFields(v, OPTIONAL, false),
        } as CreateUserPayload);

    request.subscribe({
      next: (user) =>
        this.router.navigateByUrl('/users', {
          state: { flash: `User "${user.fullName}" ${original ? 'updated' : 'created'}.` },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
