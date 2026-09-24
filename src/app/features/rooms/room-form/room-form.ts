import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LucideDoorClosed, LucideLoaderCircle } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Branch, Room } from '../../../models';
import { optionalFields } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { PageHeader } from '../../../shared/ui/page-header';
import { BranchService } from '../../branches/branch.service';
import { RoomService } from '../room.service';

@Component({
  selector: 'app-room-form',
  imports: [ReactiveFormsModule, RouterLink, Alert, PageHeader, LucideDoorClosed, LucideLoaderCircle],
  templateUrl: './room-form.html',
})
export class RoomForm implements OnInit {
  private readonly api = inject(RoomService);
  private readonly branchApi = inject(BranchService);
  private readonly router = inject(Router);

  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);

  protected readonly form = inject(NonNullableFormBuilder).group({
    roomNumber: ['', [Validators.required, Validators.maxLength(20)]],
    branchId: ['', Validators.required],
    floor: ['', Validators.maxLength(20)],
    description: [''],
  });

  protected readonly branches = signal<Branch[]>([]);
  protected readonly original = signal<Room | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.id();
    forkJoin({
      branches: this.branchApi.list(),
      ...(id !== undefined ? { room: this.api.get(Number(id)) } : {}),
    }).subscribe({
      next: ({ branches, room }) => {
        this.branches.set(branches);
        if (room) {
          this.original.set(room);
          this.form.setValue({
            roomNumber: room.roomNumber,
            branchId: String(room.branch.id),
            floor: room.floor ?? '',
            description: room.description ?? '',
          });
        } else if (branches.length === 1) {
          this.form.controls.branchId.setValue(String(branches[0].id));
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

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const original = this.original();
    const v = this.form.getRawValue();
    const body = {
      roomNumber: v.roomNumber.trim(),
      branchId: Number(v.branchId),
      ...optionalFields(v, ['floor', 'description'], !!original),
    };

    this.saving.set(true);
    this.saveError.set(null);
    (original ? this.api.update(original.id, body) : this.api.create(body)).subscribe({
      next: (room) =>
        this.router.navigateByUrl('/rooms', {
          state: { flash: `${room.roomNumber} ${original ? 'updated' : 'created'}.` },
        }),
      error: (err: unknown) => {
        this.saveError.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
