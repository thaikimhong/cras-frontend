import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../api/api';
import { AuthService } from './auth.service';

/**
 * Adds `Authorization: Bearer <token>` to CRAS API calls. A 401 while a
 * session token WAS sent means that token is stale/invalid, so the session
 * is cleared and the user is sent back to /login. A 401 with no token at all
 * is expected — the public portal (`/portal`) is reachable without signing
 * in, and its API calls simply fail until the visitor logs in; that case is
 * left for the calling page to show inline (see `isUnauthorized`), not a
 * forced redirect away from the page they're browsing.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const isLogin = req.url === `${API_URL}/auth/login`;

  const request = token && !isLogin ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((err: unknown) => {
      if (token && err instanceof HttpErrorResponse && err.status === 401 && !isLogin) {
        auth.logout();
        router.navigateByUrl('/login');
      }
      return throwError(() => err);
    }),
  );
};
