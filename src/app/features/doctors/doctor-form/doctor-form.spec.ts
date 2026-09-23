import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BRANCHES, MOCK_DEPARTMENTS, MOCK_DOCTORS } from '../../../mock/mock-data';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { DoctorForm } from './doctor-form';

describe('DoctorForm', () => {
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => ({ backend, navigate } = await setupPage(DoctorForm)));
  afterEach(() => backend.verify());

  function render(id?: string) {
    const fixture = TestBed.createComponent(DoctorForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/branches`).flush(ok(MOCK_BRANCHES));
    backend.expectOne(`${API_URL}/departments`).flush(ok(MOCK_DEPARTMENTS));
    if (id) backend.expectOne(`${API_URL}/doctors/${id}`).flush(ok(MOCK_DOCTORS[0]));
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  function fillRequired(d: ReturnType<typeof render>) {
    d.type('#fullName', 'Dr. Sreyneang Chea');
    d.type('#username', 'dr.sreyneang');
    d.type('#password', 'secret1');
    d.type('#confirmPassword', 'secret1');
    d.select('#departmentId', '3');
    d.select('#branchId', '1');
  }

  it('POSTs the CreateDoctorDto shape with numeric ids and no blank optionals', () => {
    const d = render();
    fillRequired(d);
    d.type('#specialization', 'Pediatrician');
    d.submit();

    const req = backend.expectOne(`${API_URL}/doctors`);
    expect(req.request.body).toEqual({
      fullName: 'Dr. Sreyneang Chea',
      username: 'dr.sreyneang',
      password: 'secret1',
      branchId: 1,
      departmentId: 3,
      specialization: 'Pediatrician',
    });
    req.flush(ok({ ...MOCK_DOCTORS[0], id: 9, fullName: 'Dr. Sreyneang Chea' }));
    expect(navigate).toHaveBeenCalledWith('/doctors', { state: { flash: 'Doctor "Dr. Sreyneang Chea" created.' } });
  });

  it('blocks submit when passwords differ', () => {
    const d = render();
    fillRequired(d);
    d.type('#confirmPassword', 'different');
    d.submit();
    expect(d.text()).toContain("Passwords don't match.");
    backend.expectNone(`${API_URL}/doctors`);
  });

  it('edit prefills, hides password and never sends username/password', () => {
    const d = render('3');
    expect(d.q<HTMLInputElement>('#fullName').value).toBe('Dr. Visal Sok');
    expect(d.q<HTMLInputElement>('#username').disabled).toBe(true);
    expect(d.el.querySelector('#password')).toBeNull();

    d.type('#tel', '');
    d.submit();
    const req = backend.expectOne(`${API_URL}/doctors/3`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.username).toBeUndefined();
    expect(req.request.body.password).toBeUndefined();
    expect(req.request.body.tel).toBeNull();
    expect(req.request.body.branchId).toBe(1);
    req.flush(ok(MOCK_DOCTORS[0]));
  });

  it('shows the API conflict message', () => {
    const d = render();
    fillRequired(d);
    d.submit();
    backend.expectOne(`${API_URL}/doctors`).flush(...fail('Username is already taken', 409));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('Username is already taken');
    expect(navigate).not.toHaveBeenCalled();
  });
});
