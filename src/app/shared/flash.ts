import { inject, signal } from '@angular/core';
import { Router } from '@angular/router';

/**
 * One-shot success message passed between pages through navigation state,
 * e.g. `router.navigateByUrl('/branches', { state: { flash: 'Saved.' } })`.
 * Call in a component's field initializer on the destination page.
 */
export function injectFlash() {
  const message = inject(Router).currentNavigation()?.extras.state?.['flash'];
  return signal<string | null>(typeof message === 'string' ? message : null);
}

/**
 * One-shot ISO date passed through navigation state alongside `flash`, so a
 * list page can jump its date filter to whatever was just created/edited
 * instead of silently staying on today while the new item sits elsewhere.
 */
export function injectNavDate() {
  const value = inject(Router).currentNavigation()?.extras.state?.['date'];
  return typeof value === 'string' ? value : null;
}
