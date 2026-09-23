import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucidePlus, LucideRefreshCw, LucideSearch, LucideUserCheck, LucideUsers, LucideUserX } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { RoleName, User } from '../../../models';
import { injectFlash } from '../../../shared/flash';
import { matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { ROLES, ROLE_LABELS, UserService } from '../user.service';

const ROLE_BADGE: Record<RoleName, string> = {
  admin: 'bg-violet-50 text-violet-700',
  receptionist: 'bg-amber-50 text-amber-700',
  doctor: 'bg-sky-50 text-sky-700',
  patient: 'bg-slate-100 text-slate-700',
};

/** GET /users is paginated server-side; role and status filters are API query params. */
@Component({
  selector: 'app-user-list',
  imports: [
    RouterLink,
    Alert,
    Avatar,
    Dialog,
    PageHeader,
    Pagination,
    StatusBadge,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideUserCheck,
    LucideUsers,
    LucideUserX,
  ],
  templateUrl: './user-list.html',
})
export class UserList {
  private readonly api = inject(UserService);
  protected readonly currentUserId = inject(AuthService).user()?.id;
  protected readonly roles = ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roleBadge = ROLE_BADGE;

  protected readonly users = signal<User[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly roleFilter = signal<number | null>(null);
  protected readonly statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  /** Filters the loaded page only — the API has no search parameter. */
  protected readonly search = signal('');

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly flash = injectFlash();

  protected readonly viewing = signal<User | null>(null);
  protected readonly confirming = signal<User | null>(null);
  protected readonly togglingId = signal<number | null>(null);

  protected readonly rows = computed(() =>
    this.users().filter((u) => matches(this.search(), u.fullName, u.username, u.email, u.tel, u.branch?.name)),
  );
  protected readonly hasFilters = computed(
    () => this.roleFilter() !== null || this.statusFilter() !== 'all' || !!this.search(),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    const status = this.statusFilter();
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list({
        page: this.page(),
        limit: this.pageSize(),
        roleId: this.roleFilter() ?? undefined,
        isActive: status === 'all' ? undefined : status === 'active',
      })
      .subscribe({
        next: (result) => {
          this.users.set(result.data);
          this.total.set(result.total);
          this.loading.set(false);
          // A shrinking result (e.g. after a status change under a filter) can leave us past the last page.
          if (result.data.length === 0 && result.total > 0 && this.page() > 1) this.goTo(Math.ceil(result.total / this.pageSize()));
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.loading.set(false);
        },
      });
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected setPageSize(size: number): void {
    this.pageSize.set(size);
    this.goTo(1);
  }

  protected setRole(value: string): void {
    this.roleFilter.set(value === '' ? null : Number(value));
    this.goTo(1);
  }

  protected setStatus(value: 'all' | 'active' | 'inactive'): void {
    this.statusFilter.set(value);
    this.goTo(1);
  }

  protected resetFilters(): void {
    this.roleFilter.set(null);
    this.statusFilter.set('all');
    this.search.set('');
    this.goTo(1);
  }

  /** PUT /users/:id/status. The API refuses to deactivate the last active admin (409). */
  protected toggleStatus(user: User): void {
    this.confirming.set(null);
    this.togglingId.set(user.id);
    this.actionError.set(null);
    this.api.setStatus(user.id, !user.isActive).subscribe({
      next: (updated) => {
        this.togglingId.set(null);
        // With a status filter on, the user may no longer belong on this page.
        if (this.statusFilter() !== 'all') this.load();
        else this.users.update((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      },
      error: (err: unknown) => {
        this.actionError.set(`${user.fullName}: ${apiErrorMessage(err)}`);
        this.togglingId.set(null);
      },
    });
  }
}
