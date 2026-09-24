import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BRANCHES, MOCK_ROOMS } from '../../../mock/mock-data';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { RoomForm } from './room-form';

describe('RoomForm', () => {
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => ({ backend, navigate } = await setupPage(RoomForm)));
  afterEach(() => backend.verify());

  function render(id?: string) {
    const fixture = TestBed.createComponent(RoomForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/branches`).flush(ok(MOCK_BRANCHES));
    if (id) backend.expectOne(`${API_URL}/rooms/${id}`).flush(ok(MOCK_ROOMS[0]));
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('preselects the only branch and POSTs numeric branchId', () => {
    const d = render();
    expect(d.q<HTMLSelectElement>('#branchId').value).toBe('1');
    d.type('#roomNumber', 'Room 202');
    d.submit();
    const req = backend.expectOne(`${API_URL}/rooms`);
    expect(req.request.body).toEqual({ roomNumber: 'Room 202', branchId: 1 });
    req.flush(ok({ ...MOCK_ROOMS[0], id: 4, roomNumber: 'Room 202' }));
    expect(navigate).toHaveBeenCalledWith('/rooms', { state: { flash: 'Room 202 created.' } });
  });

  it('shows the duplicate room-number conflict', () => {
    const d = render('1');
    d.submit();
    backend.expectOne(`${API_URL}/rooms/1`).flush(...fail('Room number already exists in this branch', 409));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('already exists in this branch');
  });
});
