import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS } from '../../../mock/mock-data';
import { Booking } from '../../../models';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { BookingList } from './booking-list';

const with_ = (status: Booking['status'], id: string): Booking => ({ ...MOCK_BOOKINGS[0], id, status });
const ROWS = [with_('confirmed', 'BK-000001'), with_('arrived', 'BK-000002'), with_('completed', 'BK-000003')];

describe('BookingList', () => {
  let backend: HttpTestingController;

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  async function render(role: string) {
    sessionStorage.setItem('cras.accessToken', 'jwt');
    sessionStorage.setItem('cras.user', JSON.stringify({ id: 5, username: 'x', role: { id: 1, name: role } }));
    ({ backend } = await setupPage(BookingList));
    const fixture = TestBed.createComponent(BookingList);
    fixture.detectChanges();
    const req = backend.expectOne((r) => r.url === `${API_URL}/bookings`);
    req.flush(ok(ROWS));
    fixture.detectChanges();
    const d = driver(fixture);
    const buttons = (row: number) => [...d.el.querySelectorAll('tbody tr')[row].querySelectorAll('button')].map((b) => b.textContent!.trim());
    return { fixture, req, buttons, ...d };
  }

  it('staff: starts on today and offers only the allowed transitions', async () => {
    const d = await render('receptionist');
    expect(d.req.request.params.get('appointmentDate')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(d.buttons(0)).toEqual(['Check-In', 'No-Show', 'Cancel', 'Details']);
    expect(d.buttons(1)).toEqual(['Complete', 'Details']);
    expect(d.buttons(2)).toEqual(['Details']);
    expect(d.text()).toContain('New Booking'); // staff can book on behalf of a patient
  });

  it('patient: loads all dates, can only cancel, and can book', async () => {
    const d = await render('patient');
    expect(d.req.request.params.has('appointmentDate')).toBe(false);
    expect(d.buttons(0)).toEqual(['Cancel', 'Details']);
    expect(d.buttons(1)).toEqual(['Details']);
    expect(d.text()).toContain('New Booking');
  });

  it('check-in runs immediately and replaces the row', async () => {
    const d = await render('admin');
    (d.el.querySelectorAll('tbody tr')[0].querySelector('button') as HTMLButtonElement).click();
    const req = backend.expectOne(`${API_URL}/bookings/BK-000001/check-in`);
    expect(req.request.method).toBe('PUT');
    req.flush(ok(with_('arrived', 'BK-000001')));
    d.fixture.detectChanges();
    expect(d.buttons(0)).toEqual(['Complete', 'Details']);
  });

  it('cancel asks first, then shows the API error', async () => {
    const d = await render('admin');
    [...d.el.querySelectorAll('tbody tr')[0].querySelectorAll('button')].find((b) => b.textContent!.includes('Cancel'))!.click();
    d.fixture.detectChanges();
    backend.expectNone(`${API_URL}/bookings/BK-000001/cancel`);
    [...d.el.querySelectorAll('[role=dialog] button')].find((b) => b.textContent!.includes('Cancel Booking'))!.dispatchEvent(new Event('click'));
    backend
      .expectOne(`${API_URL}/bookings/BK-000001/cancel`)
      .flush(...fail('Cannot transition booking from "arrived" to "cancelled"', 409));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('Cannot transition booking');
  });
});
