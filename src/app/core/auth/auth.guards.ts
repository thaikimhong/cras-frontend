import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RoleName } from '../../models';
import { AuthService } from './auth.service';

/** Only signed-in users may pass; everyone else goes to /login. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() || inject(Router).createUrlTree(['/login']);
};

/** Only the given roles may pass; other signed-in users go back to the dashboard. */
export function roleGuard(roles: RoleName[]): CanActivateFn {
  return () => {
    const role = inject(AuthService).user()?.role.name;
    return (role !== undefined && roles.includes(role)) || inject(Router).createUrlTree(['/dashboard']);
  };
}

/** Keeps signed-in users away from the login page. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isAuthenticated() || inject(Router).createUrlTree(['/dashboard']);
};
