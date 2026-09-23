import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideArrowLeft,
  LucideBuilding,
  LucideCircleAlert,
  LucideImage,
  LucideLoaderCircle,
  LucideMapPin,
  LucidePhone,
} from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Branch } from '../../../models';
import { BranchLogo } from '../../../shared/ui/branch-logo';
import { BranchPayload, BranchService, branchCode } from '../branch.service';

/** Mirrors CreateBranchDto / UpdateBranchDto: only `name` is required. */
const LIMITS = { name: 100, logo: 255, phone: 20 } as const;

/** Create (`/branches/new`) and edit (`/branches/:id/edit`) page. */
@Component({
  selector: 'app-branch-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    BranchLogo,
    LucideArrowLeft,
    LucideBuilding,
    LucideCircleAlert,
    LucideImage,
    LucideLoaderCircle,
    LucideMapPin,
    LucidePhone,
  ],
  templateUrl: './branch-form.html',
})
export class BranchForm {
  private readonly api = inject(BranchService);
  private readonly router = inject(Router);

  /** Route param (bound via withComponentInputBinding); absent on /branches/new. */
  readonly id = input<string>();

  protected readonly limits = LIMITS;
  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly branchCode = branchCode;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(LIMITS.name)]],
    phone: ['', Validators.maxLength(LIMITS.phone)],
    logo: ['', Validators.maxLength(LIMITS.logo)],
    address: [''],
    description: [''],
  });

  protected readonly logoPreview = toSignal(this.form.controls.logo.valueChanges, { initialValue: '' });

  protected readonly original = signal<Branch | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.id();
    if (id === undefined) return;
    this.loading.set(true);
    this.api.get(Number(id)).subscribe({
      next: (branch) => {
        this.original.set(branch);
        this.form.setValue({
          name: branch.name,
          phone: branch.phone ?? '',
          logo: branch.logo ?? '',
          address: branch.address ?? '',
          description: branch.description ?? '',
        });
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected showError(field: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.saveError.set(null);

    const original = this.original();
    const request = original
      ? this.api.update(original.id, this.payload(true))
      : this.api.create(this.payload(false));

    request.subscribe({
      next: (branch) =>
        this.router.navigateByUrl('/branches', {
          state: { flash: `Branch "${branch.name}" ${original ? 'updated' : 'created'}.` },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }

  /**
   * Trimmed values. Blank optional fields are omitted on create; on update they
   * are sent as `null` so clearing a field actually clears it in the API.
   */
  private payload(forUpdate: boolean): BranchPayload {
    const v = this.form.getRawValue();
    const body: BranchPayload = { name: v.name.trim() };
    for (const key of ['phone', 'logo', 'address', 'description'] as const) {
      const value = v[key].trim();
      if (value) body[key] = value;
      else if (forUpdate) body[key] = null;
    }
    return body;
  }
}
