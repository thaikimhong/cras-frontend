import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../api/api';
import { AuthService } from './auth.service';

const LOGIN_OK = {
  success: true,
  message: 'Login successful',
  data: {
    accessToken: 'jwt-token',
    user: { id: 1, username: 'sothea', fullName: 'Sothea Chan', role: { id: 1, name: 'admin' }, branchId: null, departmentId: null },
  },
};

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function login(remember: boolean) {
    const result = firstValueFrom(auth.login(' sothea ', 'Passw0rd!', remember));
    const req = http.expectOne(`${API_URL}/auth/login`);
    return { result, req };
  }

  it('POSTs trimmed credentials and stores the session', async () => {
    const { result, req } = login(false);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'sothea', password: 'Passw0rd!' });
    req.flush(LOGIN_OK);

    expect((await result).user.role.name).toBe('admin');
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.token()).toBe('jwt-token');
  });

  it('does not sign in when the API rejects the credentials', async () => {
    const { result, req } = login(false);
    req.flush({ success: false, message: 'Invalid username or password' }, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toBeTruthy();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('uses localStorage only when "remember" is checked', async () => {
    const { result, req } = login(true);
    req.flush(LOGIN_OK);
    await result;
    expect(localStorage.getItem('cras.accessToken')).toBe('jwt-token');
    expect(sessionStorage.getItem('cras.accessToken')).toBeNull();
  });

  it('uses sessionStorage when "remember" is unchecked', async () => {
    const { result, req } = login(false);
    req.flush(LOGIN_OK);
    await result;
    expect(sessionStorage.getItem('cras.accessToken')).toBe('jwt-token');
    expect(localStorage.getItem('cras.accessToken')).toBeNull();
  });

  it('logout clears the session from both storages', async () => {
    const { result, req } = login(true);
    req.flush(LOGIN_OK);
    await result;
    auth.logout();

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('cras.accessToken')).toBeNull();
  });

  it('register POSTs the given details and signs the new account in (remembered)', async () => {
    const result = firstValueFrom(
      auth.register({ fullName: 'Fresh Patient', tel: '012345678', username: 'freshpatient', password: 'Passw0rd!' }),
    );
    const req = http.expectOne(`${API_URL}/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ fullName: 'Fresh Patient', tel: '012345678', username: 'freshpatient', password: 'Passw0rd!' });

    req.flush({
      success: true,
      message: 'Registration successful',
      data: { accessToken: 'jwt-new', user: { id: 9, username: 'freshpatient', fullName: 'Fresh Patient', role: { id: 4, name: 'patient' }, branchId: null, departmentId: null } },
    });

    expect((await result).user.username).toBe('freshpatient');
    expect(auth.isAuthenticated()).toBe(true);
    expect(localStorage.getItem('cras.accessToken')).toBe('jwt-new');
  });

  it('does not sign in when registration is rejected', async () => {
    const result = firstValueFrom(
      auth.register({ fullName: 'Fresh Patient', tel: '012345678', username: 'taken', password: 'Passw0rd!' }),
    );
    http.expectOne(`${API_URL}/auth/register`).flush({ success: false, message: 'Username is already taken' }, { status: 409, statusText: 'Conflict' });

    await expect(result).rejects.toBeTruthy();
    expect(auth.isAuthenticated()).toBe(false);
  });
});
