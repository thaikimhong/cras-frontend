import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RoleName } from '../../models';
import { AuthService } from './auth.service';

export function homeFor(role: RoleName | undefined): string {
  return role === 'patient' ? '/portal' : '/dashboard';
}

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() || inject(Router).createUrlTree(['/login']);
};

export function roleGuard(roles: RoleName[]): CanActivateFn {
  return () => {
    const role = inject(AuthService).user()?.role.name;
    return (role !== undefined && roles.includes(role)) || inject(Router).createUrlTree([homeFor(role)]);
  };
}

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isAuthenticated() || inject(Router).createUrlTree([homeFor(auth.user()?.role.name)]);
};
