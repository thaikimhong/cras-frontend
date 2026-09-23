import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_USERS } from '../../../mock/mock-data';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { UserList } from './user-list';

const page = (data = MOCK_USERS, total = MOCK_USERS.length, p = 1, limit = 10) => ok({ data, total, page: p, limit });

describe('UserList', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem('cras.accessToken', 'jwt');
    sessionStorage.setItem('cras.user', JSON.stringify({ id: 1, username: 'sothea', role: { id: 1, name: 'admin' } }));
    ({ backend } = await setupPage(UserList));
  });
  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  const nextList = (): TestRequest => backend.expectOne((r) => r.url === `${API_URL}/users`);

  function render() {
    const fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();
    const first = nextList();
    expect(first.request.params.get('page')).toBe('1');
    expect(first.request.params.get('limit')).toBe('10');
    first.flush(page());
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('lists users and hides Deactivate for the signed-in user', () => {
    const d = render();
    const rows = d.el.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(6);
    expect(rows[0].textContent).toContain('You');
    expect(rows[0].textContent).not.toContain('Deactivate');
    expect(rows[1].textContent).toContain('Deactivate');
  });

  it('sends role and status filters to the API and resets to page 1', () => {
    const d = render();
    d.select('select[aria-label="Filter by role"]', '3');
    let req = nextList();
    expect(req.request.params.get('roleId')).toBe('3');
    expect(req.request.params.get('page')).toBe('1');
    req.flush(page(MOCK_USERS.slice(2, 4), 2));

    d.select('select[aria-label="Filter by status"]', 'inactive');
    req = nextList();
    expect(req.request.params.get('isActive')).toBe('false');
    req.flush(page([], 0));
  });

  it('pages through the server', () => {
    const d = render();
    d.select('app-pagination select', '25');
    const req = nextList();
    expect(req.request.params.get('limit')).toBe('25');
    req.flush(page());
  });

  it('shows the last-admin 409 after confirming deactivation', () => {
    const d = render();
    const deactivate = [...d.el.querySelectorAll('tbody tr')[1].querySelectorAll('button')].find((b) =>
      b.textContent!.includes('Deactivate'),
    )!;
    deactivate.click();
    d.fixture.detectChanges();
    [...d.el.querySelectorAll('[role=dialog] button')].find((b) => b.textContent!.includes('Deactivate'))!.dispatchEvent(new Event('click'));
    d.fixture.detectChanges();

    const req = backend.expectOne(`${API_URL}/users/2/status`);
    expect(req.request.body).toEqual({ isActive: false });
    req.flush(...fail('Cannot remove or deactivate the last active administrator.', 409));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('last active administrator');
  });
});
