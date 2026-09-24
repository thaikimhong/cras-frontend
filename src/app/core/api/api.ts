import { HttpErrorResponse } from '@angular/common/http';
import { OperatorFunction, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../models';

export const API_URL = environment.apiUrl;

export function unwrap<T>(): OperatorFunction<ApiResponse<T>, T> {
  return map((res) => res.data as T);
}

export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Check that the CRAS API is running.';
    const message = (err.error as Partial<ApiResponse<unknown>> | null)?.message;
    if (message) return message;
    return `Request failed (${err.status} ${err.statusText}).`;
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

/** True when a request failed because no one is signed in (used by the public portal to show a sign-in prompt instead of a raw error). */
export function isUnauthorized(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 401;
}
