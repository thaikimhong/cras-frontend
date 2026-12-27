import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../../../core/api/api';
import { Login } from './login';

describe('Login page', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function render() {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = () => {
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      fixture.detectChanges();
    };
    return { el, fixture, type, submit };
  }

  it('shows required-field errors and sends nothing when submitted empty', () => {
    const { el, submit } = render();
    submit();

    expect(el.textContent).toContain('Username is required.');
    expect(el.textContent).toContain('Password is required.');
    backend.expectNone(`${API_URL}/auth/login`);
  });

  it("shows the API's error message on bad credentials", () => {
    const { el, fixture, type, submit } = render();
    type('#username', 'sothea');
    type('#password', 'wrong');
    submit();

    backend
      .expectOne(`${API_URL}/auth/login`)
      .flush({ success: false, message: 'Invalid username or password' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('Invalid username or password');
  });

  it('explains when the API cannot be reached', () => {
    const { el, fixture, type, submit } = render();
    type('#username', 'sothea');
    type('#password', 'Passw0rd!');
    submit();

    backend.expectOne(`${API_URL}/auth/login`).error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('Cannot reach the server');
  });

  it('navigates to the dashboard on success', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const { type, submit } = render();
    type('#username', 'dr.visal');
    type('#password', 'Passw0rd!');
    submit();

    backend.expectOne(`${API_URL}/auth/login`).flush({
      success: true,
      message: 'Login successful',
      data: {
        accessToken: 'jwt',
        user: { id: 3, username: 'dr.visal', fullName: 'Dr. Visal Sok', role: { id: 3, name: 'doctor' }, branchId: 1, departmentId: 1 },
      },
    });

    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('toggles password visibility', () => {
    const { el } = render();
    const input = el.querySelector<HTMLInputElement>('#password')!;
    expect(input.type).toBe('password');

    el.querySelector<HTMLButtonElement>('[aria-label="Show password"]')!.click();
    TestBed.tick();
    expect(input.type).toBe('text');
  });
});
