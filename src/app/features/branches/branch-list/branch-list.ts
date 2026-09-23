import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  LucideBuilding,
  LucideChevronRight,
  LucideCircleAlert,
  LucideCircleCheck,
  LucideDoorClosed,
  LucideMapPin,
  LucidePhone,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideStethoscope,
  LucideX,
} from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Branch, Doctor, Room } from '../../../models';
import { BranchLogo } from '../../../shared/ui/branch-logo';
import { BranchService, branchCode } from '../branch.service';

@Component({
  selector: 'app-branch-list',
  imports: [
    RouterLink,
    BranchLogo,
    LucideBuilding,
    LucideChevronRight,
    LucideCircleAlert,
    LucideCircleCheck,
    LucideDoorClosed,
    LucideMapPin,
    LucidePhone,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideStethoscope,
    LucideX,
  ],
  templateUrl: './branch-list.html',
})
export class BranchList {
  private readonly api = inject(BranchService);
  protected readonly branchCode = branchCode;

  protected readonly branches = signal<Branch[]>([]);
  /** Rooms/doctors only feed the counts; if they fail the list still shows. */
  private readonly rooms = signal<Room[] | null>(null);
  private readonly doctors = signal<Doctor[] | null>(null);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly syncedAt = signal<Date | null>(null);
  /** Success message handed over by the create/edit page. */
  protected readonly flash = signal<string | null>(
    (inject(Router).currentNavigation()?.extras.state?.['flash'] as string | undefined) ?? null,
  );

  protected readonly search = signal('');
  protected readonly pageSize = signal(10);
  protected readonly page = signal(1);
  protected readonly viewing = signal<Branch | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      branches: this.api.list(),
      rooms: this.api.rooms().pipe(catchError(() => of(null))),
      doctors: this.api.doctors().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ branches, rooms, doctors }) => {
        this.branches.set(branches);
        this.rooms.set(rooms);
        this.doctors.set(doctors);
        this.syncedAt.set(new Date());
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  // --- Counts ------------------------------------------------------------------

  private countBy<T>(items: T[] | null, branchId: (item: T) => number | undefined): Map<number, number> | null {
    if (!items) return null;
    const counts = new Map<number, number>();
    for (const item of items) {
      const id = branchId(item);
      if (id !== undefined) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }

  protected readonly roomCounts = computed(() => this.countBy(this.rooms(), (r) => r.branch.id));
  protected readonly doctorCounts = computed(() => this.countBy(this.doctors(), (d) => d.branch?.id));
  protected readonly totalRooms = computed(() => this.rooms()?.length ?? null);
  protected readonly totalDoctors = computed(() => this.doctors()?.length ?? null);

  // --- Search + pagination (client-side: the API returns every branch) --------

  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) return this.branches();
    return this.branches().filter((b) =>
      [b.name, b.address, b.phone, b.description, branchCode(b.id)].some((v) => v?.toLowerCase().includes(q)),
    );
  });

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  protected readonly currentPage = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly pageRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });
  protected readonly rangeStart = computed(() =>
    this.filtered().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1,
  );
  protected readonly rangeEnd = computed(() => Math.min(this.currentPage() * this.pageSize(), this.filtered().length));
  protected readonly pages = computed(() => Array.from({ length: this.pageCount() }, (_, i) => i + 1));

  protected setSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  protected setPageSize(value: string): void {
    this.pageSize.set(Number(value));
    this.page.set(1);
  }

  protected syncedLabel(): string {
    const at = this.syncedAt();
    return at ? at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
  }
}
