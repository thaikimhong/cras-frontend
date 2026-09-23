import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiResponse, AuthUser, LoginResult } from '../../models';
import { API_URL, unwrap } from '../api/api';

const TOKEN_KEY = 'cras.accessToken';
const USER_KEY = 'cras.user';

/**
 * Holds the signed-in session. "Remember this workstation" keeps it in
 * localStorage (survives browser restarts); otherwise sessionStorage (cleared
 * when the browser closes).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<{ token: string; user: AuthUser } | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  /** POST /auth/login */
  login(username: string, password: string, remember: boolean): Observable<LoginResult> {
    return this.http
      .post<ApiResponse<LoginResult>>(`${API_URL}/auth/login`, { username: username.trim(), password })
      .pipe(
        unwrap(),
        tap((result) => {
          const store = remember ? localStorage : sessionStorage;
          store.setItem(TOKEN_KEY, result.accessToken);
          store.setItem(USER_KEY, JSON.stringify(result.user));
          this.session.set({ token: result.accessToken, user: result.user });
        }),
      );
  }

  logout(): void {
    for (const store of [localStorage, sessionStorage]) {
      store.removeItem(TOKEN_KEY);
      store.removeItem(USER_KEY);
    }
    this.session.set(null);
  }

  private restore(): { token: string; user: AuthUser } | null {
    for (const store of [localStorage, sessionStorage]) {
      const token = store.getItem(TOKEN_KEY);
      const user = store.getItem(USER_KEY);
      if (token && user) {
        try {
          return { token, user: JSON.parse(user) as AuthUser };
        } catch {
          store.removeItem(TOKEN_KEY);
          store.removeItem(USER_KEY);
        }
      }
    }
    return null;
  }
}
