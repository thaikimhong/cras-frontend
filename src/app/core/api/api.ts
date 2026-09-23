import { HttpErrorResponse } from '@angular/common/http';
import { OperatorFunction, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../models';

export const API_URL = environment.apiUrl;

/** Unwraps the API's `{ success, message, data }` envelope to just `data`. */
export function unwrap<T>(): OperatorFunction<ApiResponse<T>, T> {
  return map((res) => res.data as T);
}

/** A user-readable message for any failed API call. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Check that the CRAS API is running.';
    const message = (err.error as Partial<ApiResponse<unknown>> | null)?.message;
    if (message) return message;
    return `Request failed (${err.status} ${err.statusText}).`;
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}
