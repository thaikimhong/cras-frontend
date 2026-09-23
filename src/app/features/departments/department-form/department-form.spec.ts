import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_DEPARTMENTS } from '../../../mock/mock-data';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { DepartmentForm } from './department-form';

describe('DepartmentForm', () => {
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => ({ backend, navigate } = await setupPage(DepartmentForm)));
  afterEach(() => backend.verify());

  function render(id?: string) {
    const fixture = TestBed.createComponent(DepartmentForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('requires a name', () => {
    const d = render();
    d.submit();
    expect(d.text()).toContain('Department name is required.');
    backend.expectNone(`${API_URL}/departments`);
  });

  it('POSTs only name (+ description when given)', () => {
    const d = render();
    d.type('#name', ' Cardiology ');
    d.submit();
    const req = backend.expectOne(`${API_URL}/departments`);
    expect(req.request.body).toEqual({ name: 'Cardiology' });
    req.flush(ok({ id: 4, name: 'Cardiology', description: null }));
    expect(navigate).toHaveBeenCalledWith('/doctors/departments', {
      state: { flash: 'Department "Cardiology" created.' },
    });
  });

  it('edit PUTs and clears a blanked description with null', () => {
    const d = render('2');
    backend.expectOne(`${API_URL}/departments/2`).flush(ok(MOCK_DEPARTMENTS[1]));
    d.fixture.detectChanges();
    d.type('#description', '');
    d.submit();
    const req = backend.expectOne(`${API_URL}/departments/2`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Dermatology', description: null });
    req.flush(ok(MOCK_DEPARTMENTS[1]));
  });

  it('shows "Department not found"', () => {
    const d = render('99');
    backend.expectOne(`${API_URL}/departments/99`).flush(...fail('Department not found', 404));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('Department not found');
  });
});
