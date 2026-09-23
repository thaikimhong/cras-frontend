import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import {
  LucideChevronDown,
  LucideDynamicIcon,
  LucideLogOut,
  LucideMenu,
  LucideSearch,
  LucideX,
} from '@lucide/angular';
import { AuthService } from '../../auth/auth.service';
import { ApiResponse, Branch } from '../../../models';
import { API_URL, unwrap } from '../../api/api';
import { Avatar } from '../../../shared/ui/avatar';
import { ROLE_TITLES, navFor } from '../nav';

/** Signed-in shell: role-filtered sidebar + top header around every app page. */
@Component({
  selector: 'app-app-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Avatar,
    LucideChevronDown,
    LucideDynamicIcon,
    LucideLogOut,
    LucideMenu,
    LucideSearch,
    LucideX,
  ],
  templateUrl: './app-layout.html',
})
export class AppLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);

  protected readonly user = this.auth.user;
  protected readonly nav = computed(() => navFor(this.user()?.role.name ?? 'patient'));
  protected readonly roleTitle = computed(() => ROLE_TITLES[this.user()?.role.name ?? 'patient']);
  /** GET /branches is admin-only, so other roles don't get the selector. */
  protected readonly branches = signal<Branch[]>([]);

  protected readonly sidebarOpen = signal(false);
  protected readonly userMenuOpen = signal(false);

  constructor() {
    if (this.user()?.role.name === 'admin') {
      this.http
        .get<ApiResponse<Branch[]>>(`${API_URL}/branches`)
        .pipe(unwrap(), takeUntilDestroyed())
        .subscribe({ next: (branches) => this.branches.set(branches), error: () => this.branches.set([]) });
    }

    // Close the mobile drawer and user menu after navigating.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.sidebarOpen.set(false);
        this.userMenuOpen.set(false);
      });
  }

  protected signOut(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
