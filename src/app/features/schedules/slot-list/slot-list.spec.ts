import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS, MOCK_DOCTORS, MOCK_TIME_SLOTS } from '../../../mock/mock-data';
import { driver, ok, setupPage } from '../../../../testing/helpers';
import { SlotList } from './slot-list';

const signIn = (id: number, username: string, role: string) => {
  sessionStorage.setItem('cras.accessToken', 'jwt');
  sessionStorage.setItem('cras.user', JSON.stringify({ id, username, role: { id: 1, name: role } }));
};

describe('SlotList', () => {
  let backend: HttpTestingController;

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  it('doctor: GET /bookings is now allowed (scoped to own slots server-side) and the patient shows read-only', async () => {
    signIn(3, 'dr.visal', 'doctor');
    ({ backend } = await setupPage(SlotList));
    const fixture = TestBed.createComponent(SlotList);
    fixture.detectChanges();

    const slotsReq = backend.expectOne((r) => r.url === `${API_URL}/time-slots`);
    expect(slotsReq.request.params.get('doctorId')).toBe('3'); // doctors only ever see their own schedule
    slotsReq.flush(ok(MOCK_TIME_SLOTS));
    const bookingsReq = backend.expectOne((r) => r.url === `${API_URL}/bookings`);
    backend.expectNone(`${API_URL}/doctors`); // GET /doctors is still admin/receptionist only
    bookingsReq.flush(ok(MOCK_BOOKINGS));
    fixture.detectChanges();

    const d = driver(fixture);
    expect(d.text()).toContain('Mony Heng'); // the patient on their booked slot
    // Doctors can't reach the staff /bookings page, so the booking id is plain text, not a link.
    const bookingCell = [...d.el.querySelectorAll('td')].find((td) => td.textContent!.includes('BK-000001'));
    expect(bookingCell!.querySelector('a')).toBeNull();
  });

  it('receptionist: GET /doctors is now allowed, so specializations show up', async () => {
    signIn(2, 'bopha', 'receptionist');
    ({ backend } = await setupPage(SlotList));
    const fixture = TestBed.createComponent(SlotList);
    fixture.detectChanges();

    backend.expectOne((r) => r.url === `${API_URL}/time-slots`).flush(ok(MOCK_TIME_SLOTS));
    backend.expectOne((r) => r.url === `${API_URL}/bookings`).flush(ok(MOCK_BOOKINGS));
    backend.expectOne(`${API_URL}/doctors`).flush(ok(MOCK_DOCTORS));
    fixture.detectChanges();

    const d = driver(fixture);
    expect(d.text()).toContain('General Practitioner');
  });
});
