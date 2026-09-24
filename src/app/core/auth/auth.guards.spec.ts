import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RoleName } from '../../models';
import { homeFor, roleGuard } from './auth.guards';

function signInAs(role: RoleName) {
  sessionStorage.setItem('cras.accessToken', 'jwt');
  sessionStorage.setItem('cras.user', JSON.stringify({ id: 1, username: 'x', role: { id: 1, name: role } }));
}

describe('homeFor', () => {
  it('sends patients to the portal and everyone else to the staff dashboard', () => {
    expect(homeFor('patient')).toBe('/portal');
    expect(homeFor('admin')).toBe('/dashboard');
    expect(homeFor('receptionist')).toBe('/dashboard');
    expect(homeFor('doctor')).toBe('/dashboard');
    expect(homeFor(undefined)).toBe('/dashboard');
  });
});

describe('roleGuard', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('allows a role in the list', () => {
    signInAs('admin');
    const result = TestBed.runInInjectionContext(() => roleGuard(['admin', 'receptionist'])({} as never, {} as never));
    expect(result).toBe(true);
  });

  it('redirects a patient trying to reach the staff area to /portal, not /dashboard', () => {
    signInAs('patient');
    const result = TestBed.runInInjectionContext(() => roleGuard(['admin', 'receptionist'])({} as never, {} as never));
    expect(String(result)).toContain('/portal');
  });

  it('redirects a disallowed staff role to /dashboard', () => {
    signInAs('doctor');
    const result = TestBed.runInInjectionContext(() => roleGuard(['admin'])({} as never, {} as never));
    expect(String(result)).toContain('/dashboard');
    expect(String(result)).not.toContain('/portal');
  });
});
