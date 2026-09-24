import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBuilding, LucideDoorClosed, LucidePlus, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { Room } from '../../../models';
import { injectFlash } from '../../../shared/flash';
import { clientPaging, matches } from '../../../shared/list';
import { Alert } from '../../../shared/ui/alert';
import { Dialog } from '../../../shared/ui/dialog';
import { PageHeader } from '../../../shared/ui/page-header';
import { Pagination } from '../../../shared/ui/pagination';
import { RoomService } from '../room.service';

@Component({
  selector: 'app-room-list',
  imports: [
    RouterLink,
    Alert,
    Dialog,
    PageHeader,
    Pagination,
    LucideBuilding,
    LucideDoorClosed,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
  ],
  templateUrl: './room-list.html',
})
export class RoomList {
  private readonly api = inject(RoomService);

  protected readonly rooms = signal<Room[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly flash = injectFlash();
  protected readonly search = signal('');
  protected readonly branchFilter = signal<number | null>(null);
  protected readonly viewing = signal<Room | null>(null);

  protected readonly branches = computed(() => {
    const map = new Map(this.rooms().map((r) => [r.branch.id, r.branch]));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  });

  protected readonly filtered = computed(() => {
    const branch = this.branchFilter();
    return this.rooms().filter(
      (r) =>
        (branch === null || r.branch.id === branch) &&
        matches(this.search(), r.roomNumber, r.floor, r.description, r.branch.name),
    );
  });
  protected readonly paging = clientPaging(this.filtered);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (rooms) => {
        this.rooms.set(rooms);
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

  protected setBranch(value: string): void {
    this.branchFilter.set(value === '' ? null : Number(value));
    this.paging.reset();
  }

  protected badge(room: Room): string {
    return room.roomNumber.replace(/^room\s*/i, '').slice(0, 4);
  }
}
