import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiResponse, AuthUser, LoginResult, User } from '../../models';
import { API_URL, unwrap } from '../api/api';

const TOKEN_KEY = 'cras.accessToken';
const USER_KEY = 'cras.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<{ token: string; user: AuthUser } | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  login(username: string, password: string, remember: boolean): Observable<LoginResult> {
    return this.http
      .post<ApiResponse<LoginResult>>(`${API_URL}/auth/login`, { username: username.trim(), password })
      .pipe(
        unwrap(),
        tap((result) => this.persist(result, remember)),
      );
  }

  register(details: { username: string; password: string; fullName: string; tel: string; email?: string }): Observable<LoginResult> {
    return this.http.post<ApiResponse<LoginResult>>(`${API_URL}/auth/register`, details).pipe(
      unwrap(),
      tap((result) => this.persist(result, true)),
    );
  }

  me(): Observable<User> {
    return this.http.get<ApiResponse<User>>(`${API_URL}/auth/me`).pipe(unwrap());
  }

  logout(): void {
    for (const store of [localStorage, sessionStorage]) {
      store.removeItem(TOKEN_KEY);
      store.removeItem(USER_KEY);
    }
    this.session.set(null);
  }

  private persist(result: LoginResult, remember: boolean): void {
    const store = remember ? localStorage : sessionStorage;
    store.setItem(TOKEN_KEY, result.accessToken);
    store.setItem(USER_KEY, JSON.stringify(result.user));
    this.session.set({ token: result.accessToken, user: result.user });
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
