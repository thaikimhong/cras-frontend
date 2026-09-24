import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../api/api';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('cras.accessToken', 'jwt-token');
    sessionStorage.setItem('cras.user', JSON.stringify({ id: 1, username: 'sothea', role: { id: 1, name: 'admin' } }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('adds the bearer token to API requests', () => {
    http.get(`${API_URL}/doctors`).subscribe();
    const req = backend.expectOne(`${API_URL}/doctors`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    req.flush({});
  });

  it('does not send the token to other hosts', () => {
    http.get('https://example.com/x').subscribe();
    const req = backend.expectOne('https://example.com/x');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('signs out and redirects to /login on a 401', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    http.get(`${API_URL}/doctors`).subscribe({ error: () => undefined });
    backend
      .expectOne(`${API_URL}/doctors`)
      .flush({ success: false, message: 'Invalid or expired token' }, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('does not redirect on a 401 when no one was signed in (anonymous portal visitor)', () => {
    sessionStorage.clear();
    localStorage.clear();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    http.get(`${API_URL}/bookings`).subscribe({ error: () => undefined });
    backend
      .expectOne(`${API_URL}/bookings`)
      .flush({ success: false, message: 'Authentication required' }, { status: 401, statusText: 'Unauthorized' });

    expect(navigate).not.toHaveBeenCalled();
  });
});
