import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideChevronDown, LucideLoaderCircle, LucideLogIn, LucideLogOut, LucideSearch } from '@lucide/angular';
import { apiErrorMessage } from '../../api/api';
import { AuthService } from '../../auth/auth.service';
import { Booking } from '../../../models';
import { clockTime, dayLabel } from '../../../shared/format';
import { Avatar } from '../../../shared/ui/avatar';
import { BookingStatusBadge } from '../../../shared/ui/booking-status-badge';
import { Dialog } from '../../../shared/ui/dialog';
import { PortalService } from '../../../features/portal/portal.service';

@Component({
  selector: 'app-patient-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Avatar,
    BookingStatusBadge,
    Dialog,
    LucideChevronDown,
    LucideLoaderCircle,
    LucideLogIn,
    LucideLogOut,
    LucideSearch,
  ],
  templateUrl: './patient-layout.html',
})
export class PatientLayout {
  private readonly auth = inject(AuthService);
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);

  protected readonly user = this.auth.user;
  protected readonly dayLabel = dayLabel;
  protected readonly clockTime = clockTime;
  protected readonly links = [
    { label: 'Book a Visit', path: '/portal/book' },
    { label: 'My Bookings', path: '/portal/bookings' },
    { label: 'Visit History', path: '/portal/history' },
    { label: 'My Profile', path: '/portal/profile' },
  ];

  protected readonly menuOpen = signal(false);
  protected readonly lookupId = signal('');
  protected readonly lookingUp = signal(false);
  protected readonly lookupResult = signal<Booking | null>(null);
  protected readonly lookupError = signal<string | null>(null);

  protected lookup(): void {
    let id = this.lookupId().trim().toUpperCase().replace(/^#/, '');
    if (!id) return;
    if (/^\d+$/.test(id)) id = `BK-${id.padStart(6, '0')}`;
    this.lookingUp.set(true);
    this.lookupError.set(null);
    this.portal.lookup(id).subscribe({
      next: (booking) => {
        this.lookupResult.set(booking);
        this.lookingUp.set(false);
      },
      error: (err: unknown) => {
        this.lookupError.set(`${id}: ${apiErrorMessage(err)}`);
        this.lookupResult.set(null);
        this.lookingUp.set(false);
      },
    });
  }

  protected closeLookup(): void {
    this.lookupResult.set(null);
    this.lookupError.set(null);
  }

  protected signOut(): void {
    this.portal.reset();
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
