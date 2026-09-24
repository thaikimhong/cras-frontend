import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS, MOCK_TIME_SLOTS } from '../../../mock/mock-data';
import { TimeSlot } from '../../../models';
import { isoDate } from '../../../shared/format';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { BookVisit } from './book-visit';

const today = isoDate();
// The component's "already started" check only applies to slots dated exactly
// `today`; dating the mock slots in the future (while still answering the
// query for `today`) keeps these tests independent of the real wall-clock time.
const FUTURE = '2099-01-05';

// dr.visal only, so "pick the first doctor" is unambiguous in these tests.
const visalSlots: TimeSlot[] = [
  { ...MOCK_TIME_SLOTS[0], id: 21, appointmentDate: FUTURE, status: 'available', startTime: '09:00:00', endTime: '09:20:00' },
  { ...MOCK_TIME_SLOTS[0], id: 22, appointmentDate: FUTURE, status: 'available', startTime: '14:00:00', endTime: '14:20:00' },
  { ...MOCK_TIME_SLOTS[0], id: 23, appointmentDate: FUTURE, status: 'booked', startTime: '10:00:00', endTime: '10:20:00' },
  { ...MOCK_TIME_SLOTS[1], id: 24, appointmentDate: FUTURE }, // blocked, 09:20
];

describe('BookVisit', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    ({ backend } = await setupPage(BookVisit));
  });
  afterEach(() => backend.verify());

  function render(slots: TimeSlot[]) {
    const fixture = TestBed.createComponent(BookVisit);
    fixture.detectChanges();
    backend.expectOne((r) => r.url === `${API_URL}/time-slots` && r.params.get('appointmentDate') === today).flush(ok(slots));
    backend.expectOne(`${API_URL}/bookings`).flush(ok(MOCK_BOOKINGS));
    fixture.detectChanges();
    const d = driver(fixture);
    // Doctor cards are the only elements with aria-pressed — scopes past the
    // unrelated "Your visit history" panel, which also names dr.visal.
    const doctorCards = () => [...d.el.querySelectorAll('[aria-pressed]')].map((b) => b.textContent);
    return { fixture, doctorCards, ...d };
  }

  it('groups slots into one card per doctor, with a free-slot count', () => {
    const d = render([...visalSlots, { ...MOCK_TIME_SLOTS[2], id: 25, appointmentDate: FUTURE, status: 'available' }]);
    expect(d.doctorCards().join(' ')).toContain('Dr. Visal Sok');
    expect(d.doctorCards().join(' ')).toContain('Dr. Dara Meak');
    expect(d.doctorCards().join(' ')).toContain('2 open'); // dr.visal: 2 available, 1 booked, 1 blocked
  });

  it('"only free slots" hides a fully-booked doctor', () => {
    const d = render([{ ...MOCK_TIME_SLOTS[0], id: 30, appointmentDate: FUTURE, status: 'booked' }]);
    expect(d.doctorCards()).toHaveLength(0);
    d.q<HTMLInputElement>('input[type=checkbox]').click();
    d.fixture.detectChanges();
    expect(d.doctorCards().join(' ')).toContain('Dr. Visal Sok');
    expect(d.doctorCards().join(' ')).toContain('Fully booked');
  });

  it('cannot pick a taken or blocked slot', () => {
    const d = render(visalSlots);
    const taken = [...d.el.querySelectorAll('span')].find((s) => s.textContent!.trim().startsWith('10:00'));
    expect(taken?.tagName).toBe('SPAN'); // not a <button> — unclickable
    const blocked = [...d.el.querySelectorAll('span')].find((s) => s.textContent!.includes('Unavailable'));
    expect(blocked?.tagName).toBe('SPAN');
  });

  it('a guest (no account) must give a name and phone before confirming', () => {
    const d = render(visalSlots);
    expect(d.el.querySelector('#notes')).toBeNull(); // no slot chosen yet
    [...d.el.querySelectorAll('button')].find((b) => b.textContent!.trim() === '09:00')!.click();
    d.fixture.detectChanges();
    expect(d.el.querySelector('#notes')).not.toBeNull(); // step 3 now shows the confirmation form
    expect(d.el.querySelector('#guestName')).not.toBeNull(); // no signed-in user: guest details are required

    const confirmBtn = d.q<HTMLButtonElement>('button.btn-primary.flex-1');
    expect(confirmBtn.disabled).toBe(true); // guest name/phone not filled in yet

    d.type('#guestName', 'Sok Dara');
    d.type('#guestPhone', '012345678');
    d.type('#notes', ' Fever ');
    expect(confirmBtn.disabled).toBe(false);
    confirmBtn.click();

    const req = backend.expectOne((r) => r.method === 'POST' && r.url === `${API_URL}/bookings`);
    expect(req.request.body).toEqual({ slotId: 21, complaintNotes: 'Fever', guestName: 'Sok Dara', guestPhone: '012345678' });
    req.flush(ok({ ...MOCK_BOOKINGS[0], id: 'BK-000099', slot: { ...MOCK_BOOKINGS[0].slot, appointmentDate: FUTURE, startTime: '09:00:00' } }));
    // Booking success reloads the grid for the same date.
    backend.expectOne((r) => r.url === `${API_URL}/time-slots`).flush(ok(visalSlots));
    d.fixture.detectChanges();
    expect(d.text()).toContain('BK-000099');
  });

  it('a signed-in patient books without guest details or a patientId', () => {
    sessionStorage.setItem('cras.accessToken', 'jwt-token');
    sessionStorage.setItem(
      'cras.user',
      JSON.stringify({ id: 9, username: 'dara', fullName: 'Sok Dara', role: { id: 4, name: 'patient' } }),
    );
    const d = render(visalSlots);
    [...d.el.querySelectorAll('button')].find((b) => b.textContent!.trim() === '09:00')!.click();
    d.fixture.detectChanges();
    expect(d.el.querySelector('#guestName')).toBeNull(); // signed in: no guest details needed

    d.q<HTMLButtonElement>('button.btn-primary.flex-1').click();
    const req = backend.expectOne((r) => r.method === 'POST' && r.url === `${API_URL}/bookings`);
    expect(req.request.body).toEqual({ slotId: 21 });
    req.flush(ok(MOCK_BOOKINGS[0]));
    backend.expectOne((r) => r.url === `${API_URL}/time-slots`).flush(ok(visalSlots));
  });

  it('shows the API error when the slot was just taken by someone else', () => {
    const d = render(visalSlots);
    [...d.el.querySelectorAll('button')].find((b) => b.textContent!.trim() === '14:00')!.click();
    d.fixture.detectChanges();
    d.type('#guestName', 'Sok Dara');
    d.type('#guestPhone', '012345678');
    d.q<HTMLButtonElement>('button.btn-primary.flex-1').click();
    backend.expectOne((r) => r.method === 'POST').flush(...fail('The selected time slot is no longer available', 409));
    backend.expectOne((r) => r.url === `${API_URL}/time-slots`).flush(ok(visalSlots));
    d.fixture.detectChanges();
    expect(d.text()).toContain('no longer available');
  });
});
