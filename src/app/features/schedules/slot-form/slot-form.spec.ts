import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS, MOCK_DOCTORS, MOCK_ROOMS, MOCK_TIME_SLOTS } from '../../../mock/mock-data';
import { driver, ok, setupPage } from '../../../../testing/helpers';
import { SlotForm } from './slot-form';

const signIn = (role: string) => {
  sessionStorage.setItem('cras.accessToken', 'jwt');
  sessionStorage.setItem('cras.user', JSON.stringify({ id: 1, username: 'x', role: { id: 1, name: role } }));
};

describe('SlotForm', () => {
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    backend.verify();
    sessionStorage.clear();
  });

  async function render(role: string, id?: string) {
    signIn(role);
    ({ backend, navigate } = await setupPage(SlotForm));
    const fixture = TestBed.createComponent(SlotForm);
    fixture.componentRef.setInput('date', '2026-09-05');
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  const flushAdminOptions = () => {
    backend.expectOne(`${API_URL}/doctors`).flush(ok(MOCK_DOCTORS));
    backend.expectOne(`${API_URL}/rooms`).flush(ok(MOCK_ROOMS));
  };

  /** Answer the debounced conflict-check GETs. */
  const flushChecks = (doctorSlots = MOCK_TIME_SLOTS, roomSlots = MOCK_TIME_SLOTS) => {
    for (const req of backend.match((r) => r.url === `${API_URL}/time-slots`)) {
      req.flush(ok(req.request.params.has('doctorId') ? doctorSlots : roomSlots));
    }
  };

  it('admin: POSTs the CreateTimeSlotDto shape', async () => {
    const d = await render('admin');
    flushAdminOptions();
    d.fixture.detectChanges();
    d.select('#doctorId', '3');
    d.select('#roomId', '1');
    d.type('#startTime', '11:00');
    d.type('#endTime', '11:20');
    vi.advanceTimersByTime(300);
    flushChecks();
    d.fixture.detectChanges();
    expect(d.text()).toContain('ready to allocate');

    d.submit();
    const req = backend.expectOne((r) => r.method === 'POST' && r.url === `${API_URL}/time-slots`);
    expect(req.request.body).toEqual({
      doctorId: 3,
      roomId: 1,
      appointmentDate: '2026-09-05',
      startTime: '11:00',
      endTime: '11:20',
    });
    req.flush(ok({ ...MOCK_TIME_SLOTS[0], id: 9, startTime: '11:00:00', endTime: '11:20:00' }));
    expect(navigate).toHaveBeenCalledTimes(1); // back to /schedules with a flash message
  });

  it('previews an overlap with the doctor’s existing slot', async () => {
    const d = await render('admin');
    flushAdminOptions();
    d.fixture.detectChanges();
    d.select('#doctorId', '3');
    d.select('#roomId', '3');
    d.type('#startTime', '09:10');
    d.type('#endTime', '09:30');
    vi.advanceTimersByTime(300);
    flushChecks(MOCK_TIME_SLOTS.filter((s) => s.doctor.id === 3), []);
    d.fixture.detectChanges();
    expect(d.text()).toContain('Scheduling conflict');
    expect(d.text()).toContain('Dr. Visal Sok already has 09:00–09:20');
  });

  it('receptionist: also gets the real doctor/room lists (GET /doctors and /rooms now allow receptionist)', async () => {
    const d = await render('receptionist');
    flushAdminOptions();
    d.fixture.detectChanges();
    expect(d.q<HTMLSelectElement>('#doctorId').options.length).toBe(3); // placeholder + 2 doctors
    expect(d.q<HTMLSelectElement>('#roomId').options.length).toBe(4); // placeholder + 3 rooms
  });

  it('booked slot: locks scheduling fields and PUTs only the description', async () => {
    const d = await render('admin', '1');
    flushAdminOptions();
    backend.expectOne(`${API_URL}/time-slots/1`).flush(ok(MOCK_TIME_SLOTS[0]));
    backend.expectOne((r) => r.url === `${API_URL}/bookings`).flush(ok(MOCK_BOOKINGS));
    d.fixture.detectChanges();
    vi.advanceTimersByTime(300);
    expect(d.q<HTMLSelectElement>('#doctorId').disabled).toBe(true);
    expect(d.text()).toContain('This slot has a booking');

    d.type('#description', 'Morning consultation');
    vi.advanceTimersByTime(300);
    d.submit();
    const req = backend.expectOne((r) => r.method === 'PUT');
    expect(req.request.body).toEqual({ description: 'Morning consultation' });
    req.flush(ok(MOCK_TIME_SLOTS[0]));
  });
});
