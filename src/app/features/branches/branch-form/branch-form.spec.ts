import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../../../core/api/api';
import { MOCK_BRANCHES } from '../../../mock/mock-data';
import { BranchForm } from './branch-form';

const ok = <T>(data: T) => ({ success: true, message: 'ok', data });

describe('BranchForm', () => {
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BranchForm],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  function render(id?: string) {
    const fixture = TestBed.createComponent(BranchForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = () => {
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      fixture.detectChanges();
    };
    return { el, fixture, type, submit };
  }

  it('requires a name and sends nothing without one', () => {
    const { el, submit } = render();
    submit();
    expect(el.textContent).toContain('Branch name is required.');
    backend.expectNone(`${API_URL}/branches`);
  });

  it('creates with trimmed values and omits blank optional fields', () => {
    const { type, submit } = render();
    type('#name', '  Westside Clinic  ');
    type('#phone', '012 345 678');
    submit();

    const req = backend.expectOne(`${API_URL}/branches`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Westside Clinic', phone: '012 345 678' });
    req.flush(ok({ ...MOCK_BRANCHES[0], id: 2, name: 'Westside Clinic' }));

    expect(navigate).toHaveBeenCalledWith('/branches', { state: { flash: 'Branch "Westside Clinic" created.' } });
  });

  it('edit loads the branch, PUTs changes and sends null for cleared fields', () => {
    const { el, fixture, type, submit } = render('1');
    backend.expectOne(`${API_URL}/branches/1`).flush(ok(MOCK_BRANCHES[0]));
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#name')!.value).toBe('Kimhong Clinic');

    type('#description', '');
    submit();

    const req = backend.expectOne(`${API_URL}/branches/1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      name: 'Kimhong Clinic',
      phone: '023999111',
      logo: 'https://clinic.com/logo.png',
      address: 'St. 252, Phnom Penh, Cambodia',
      description: null,
    });
    req.flush(ok(MOCK_BRANCHES[0]));
  });

  it('shows the API validation message when saving fails', () => {
    const { el, fixture, type, submit } = render();
    type('#name', 'X');
    submit();
    backend
      .expectOne(`${API_URL}/branches`)
      .flush({ success: false, message: 'phone must be shorter than or equal to 20 characters' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('phone must be shorter');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows "Branch not found" for an unknown id', () => {
    const { el, fixture } = render('999');
    backend
      .expectOne(`${API_URL}/branches/999`)
      .flush({ success: false, message: 'Branch not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('Branch not found');
  });
});
