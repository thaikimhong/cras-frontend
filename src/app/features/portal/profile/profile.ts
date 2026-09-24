import { Component, inject, signal } from '@angular/core';
import { LucideInfo } from '@lucide/angular';
import { apiErrorMessage, isUnauthorized } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { User } from '../../../models';
import { Alert } from '../../../shared/ui/alert';
import { Avatar } from '../../../shared/ui/avatar';
import { SignInPrompt } from '../../../shared/ui/sign-in-prompt';
import { PortalService } from '../portal.service';

@Component({
  selector: 'app-profile',
  imports: [Alert, Avatar, SignInPrompt, LucideInfo],
  template: `
    <h1 class="text-2xl font-bold text-slate-900">My Profile</h1>
    <p class="mt-1 text-sm text-slate-500">Your account details at the clinic.</p>

    @if (unauthorized()) {
      <app-sign-in-prompt class="mt-5 block" message="Sign in to see your profile." />
    } @else {

    @if (error(); as message) {
      <app-alert class="mt-5 block" [message]="message" />
    }

    <div class="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
      <section class="card p-6" [class.opacity-60]="!user()">
        @if (user(); as u) {
          <div class="flex items-center gap-4">
            <app-avatar [name]="u.fullName" [size]="64" />
            <div>
              <p class="text-xl font-semibold text-slate-900">{{ u.fullName }}</p>
              <p class="text-sm text-slate-500">&#64;{{ u.username }} · Patient since {{ u.createdAt.slice(0, 10) }}</p>
            </div>
          </div>
          <dl class="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div><dt class="text-xs text-slate-500">Email</dt><dd class="text-sm text-slate-800">{{ u.email || '—' }}</dd></div>
            <div><dt class="text-xs text-slate-500">Phone</dt><dd class="text-sm text-slate-800">{{ u.tel || '—' }}</dd></div>
            <div><dt class="text-xs text-slate-500">Gender</dt><dd class="text-sm text-slate-800 capitalize">{{ u.gender || '—' }}</dd></div>
            <div><dt class="text-xs text-slate-500">Date of birth</dt><dd class="text-sm text-slate-800">{{ u.dateOfBirth || '—' }}</dd></div>
            <div><dt class="text-xs text-slate-500">Account status</dt><dd class="text-sm text-slate-800">{{ u.isActive ? 'Active' : 'Inactive' }}</dd></div>
            <div><dt class="text-xs text-slate-500">Visits booked</dt><dd class="text-sm text-slate-800">{{ portal.bookings().length }}</dd></div>
          </dl>
        } @else if (!error()) {
          <p class="text-sm text-slate-500">Loading…</p>
        }
      </section>

      <aside class="card h-fit p-5 text-sm">
        <p class="flex items-center gap-2 font-semibold text-slate-900"><svg lucideInfo [size]="16" class="text-brand-600"></svg> Need to update your details?</p>
        <p class="mt-2 text-slate-600">
          Please ask the clinic front desk to update your contact details or reset your password.
        </p>
      </aside>
    </div>

    }
  `,
})
export class Profile {
  protected readonly portal = inject(PortalService);
  protected readonly user = signal<User | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly unauthorized = signal(false);

  constructor() {
    this.portal.ensureLoaded();
    inject(AuthService)
      .me()
      .subscribe({
        next: (u) => this.user.set(u),
        error: (err: unknown) => {
          if (isUnauthorized(err)) {
            this.unauthorized.set(true);
          } else {
            this.error.set(apiErrorMessage(err));
          }
        },
      });
  }
}
