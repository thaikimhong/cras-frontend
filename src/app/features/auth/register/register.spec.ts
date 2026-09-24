import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../../../core/api/api';
import { Register } from './register';

describe('Register page', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function render() {
    const fixture = TestBed.createComponent(Register);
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
    const fillValid = () => {
      type('#fullName', 'Fresh Patient');
      type('#tel', '012345678');
      type('#username', 'freshpatient');
      type('#password', 'Passw0rd!');
      type('#confirmPassword', 'Passw0rd!');
    };
    return { el, fixture, type, submit, fillValid };
  }

  it('shows required-field errors and sends nothing when submitted empty', () => {
    const { el, submit } = render();
    submit();

    expect(el.textContent).toContain('Full name is required.');
    expect(el.textContent).toContain('A valid phone number is required.');
    backend.expectNone(`${API_URL}/auth/register`);
  });

  it('blocks submission when the passwords do not match', () => {
    const { el, type, submit, fillValid } = render();
    fillValid();
    type('#confirmPassword', 'SomethingElse!');
    submit();

    expect(el.textContent).toContain('Passwords do not match.');
    backend.expectNone(`${API_URL}/auth/register`);
  });

  it("shows the API's error message when the phone/username is already taken", () => {
    const { el, fixture, submit, fillValid } = render();
    fillValid();
    submit();

    backend
      .expectOne(`${API_URL}/auth/register`)
      .flush({ success: false, message: 'Username is already taken' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('Username is already taken');
  });

  it('omits email from the payload when left blank', () => {
    const { submit, fillValid } = render();
    fillValid();
    submit();

    const req = backend.expectOne(`${API_URL}/auth/register`);
    expect(req.request.body).toEqual({
      fullName: 'Fresh Patient',
      tel: '012345678',
      username: 'freshpatient',
      password: 'Passw0rd!',
    });
  });

  it('trims fullName/tel/username/email before sending, so login with the typed username matches', () => {
    const { submit, type } = render();
    type('#fullName', '  Fresh Patient  ');
    type('#tel', ' 012345678 ');
    type('#username', ' freshpatient ');
    type('#email', ' fresh@example.com ');
    type('#password', 'Passw0rd!');
    type('#confirmPassword', 'Passw0rd!');
    submit();

    const req = backend.expectOne(`${API_URL}/auth/register`);
    expect(req.request.body).toEqual({
      fullName: 'Fresh Patient',
      tel: '012345678',
      username: 'freshpatient',
      email: 'fresh@example.com',
      password: 'Passw0rd!',
    });
  });

  it('registers and navigates to the patient portal on success', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const { submit, fillValid } = render();
    fillValid();
    submit();

    backend.expectOne(`${API_URL}/auth/register`).flush({
      success: true,
      message: 'Registration successful',
      data: {
        accessToken: 'jwt',
        user: { id: 9, username: 'freshpatient', fullName: 'Fresh Patient', role: { id: 4, name: 'patient' }, branchId: null, departmentId: null },
      },
    });

    expect(navigate).toHaveBeenCalledWith('/portal');
  });
});
