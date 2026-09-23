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
