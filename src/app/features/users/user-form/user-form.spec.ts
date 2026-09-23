import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BRANCHES, MOCK_DEPARTMENTS, MOCK_USERS } from '../../../mock/mock-data';
import { driver, ok, setupPage } from '../../../../testing/helpers';
import { UserForm } from './user-form';

describe('UserForm', () => {
  let backend: HttpTestingController;

  beforeEach(async () => ({ backend } = await setupPage(UserForm)));
  afterEach(() => backend.verify());

  function render(id?: string) {
    const fixture = TestBed.createComponent(UserForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/branches`).flush(ok(MOCK_BRANCHES));
    backend.expectOne(`${API_URL}/departments`).flush(ok(MOCK_DEPARTMENTS));
    if (id) backend.expectOne(`${API_URL}/users/${id}`).flush(ok(MOCK_USERS[Number(id) - 1]));
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  function fillBasics(d: ReturnType<typeof render>, role: string) {
    d.type('#fullName', 'Dara Chea');
    d.type('#username', 'dara');
    d.type('#password', 'secret1');
    d.type('#confirmPassword', 'secret1');
    d.select('#roleId', role);
  }

  it('admin: branch is disabled and sent as null', () => {
    const d = render();
    fillBasics(d, '1');
    expect(d.q<HTMLSelectElement>('#branchId').disabled).toBe(true);
    d.submit();
    const req = backend.expectOne(`${API_URL}/users`);
    expect(req.request.body).toEqual({
      fullName: 'Dara Chea',
      username: 'dara',
      password: 'secret1',
      roleId: 1,
      branchId: null,
      departmentId: null,
    });
    req.flush(ok(MOCK_USERS[0]));
  });

  it('receptionist: requires a branch, no department', () => {
    const d = render();
    fillBasics(d, '2');
    d.submit();
    expect(d.text()).toContain('must have a branch');
    backend.expectNone(`${API_URL}/users`);

    d.select('#branchId', '1');
    expect(d.el.querySelector('#departmentId')).toBeNull();
    d.submit();
    const req = backend.expectOne(`${API_URL}/users`);
    expect(req.request.body).toMatchObject({ roleId: 2, branchId: 1, departmentId: null });
    req.flush(ok(MOCK_USERS[1]));
  });

  it('doctor: requires branch and department', () => {
    const d = render();
    fillBasics(d, '3');
    d.select('#branchId', '1');
    d.submit();
    expect(d.text()).toContain('A doctor must have a department.');
    d.select('#departmentId', '2');
    d.submit();
    const req = backend.expectOne(`${API_URL}/users`);
    expect(req.request.body).toMatchObject({ roleId: 3, branchId: 1, departmentId: 2 });
    req.flush(ok(MOCK_USERS[2]));
  });

  it('switching role away from doctor clears branch and department', () => {
    const d = render();
    fillBasics(d, '3');
    d.select('#branchId', '1');
    d.select('#roleId', '4');
    expect(d.q<HTMLSelectElement>('#branchId').value).toBe('');
    expect(d.q<HTMLSelectElement>('#branchId').disabled).toBe(true);
  });

  it('edit: no username, no description, and no password unless one is typed', () => {
    const d = render('2'); // bopha, receptionist @ branch 1
    expect(d.q<HTMLInputElement>('#username').disabled).toBe(true);
    expect(d.el.querySelector('#description')).toBeNull();
    d.submit();
    const req = backend.expectOne(`${API_URL}/users/2`);
    expect(req.request.method).toBe('PUT');
    const body = req.request.body;
    expect(body).toMatchObject({ fullName: 'Bopha Keo', roleId: 2, branchId: 1, departmentId: null });
    expect('username' in body || 'password' in body || 'description' in body).toBe(false);
    req.flush(ok(MOCK_USERS[1]));
  });

  it('edit: sends a new password only when typed and confirmed', () => {
    const d = render('2');
    d.type('#password', 'newpass1');
    d.submit();
    expect(d.text()).toContain("Passwords don't match.");
    d.type('#confirmPassword', 'newpass1');
    d.submit();
    const req = backend.expectOne(`${API_URL}/users/2`);
    expect(req.request.body.password).toBe('newpass1');
    req.flush(ok(MOCK_USERS[1]));
  });
});
