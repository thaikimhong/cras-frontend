import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS } from '../../../mock/mock-data';
import { Booking } from '../../../models';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { MyVisits } from './my-visits';

const future = '2099-01-05';
const past = '2020-01-01';
const at = (id: string, date: string, status: Booking['status']): Booking => ({
  ...MOCK_BOOKINGS[0],
  id,
  status,
  slot: { ...MOCK_BOOKINGS[0].slot, appointmentDate: date },
});

const ROWS = [at('BK-000001', future, 'confirmed'), at('BK-000002', past, 'completed'), at('BK-000003', past, 'cancelled')];

describe('MyVisits', () => {
  let backend: HttpTestingController;

  beforeEach(async () => ({ backend } = await setupPage(MyVisits)));
  afterEach(() => backend.verify());

  function render(mode: 'upcoming' | 'history') {
    const fixture = TestBed.createComponent(MyVisits);
    fixture.componentRef.setInput('mode', mode);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/bookings`).flush(ok(ROWS));
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('upcoming mode: only the future confirmed booking, with a Cancel button', () => {
    const d = render('upcoming');
    expect(d.text()).toContain('BK-000001');
    expect(d.text()).not.toContain('BK-000002');
    expect(d.text()).not.toContain('BK-000003');
    expect(d.q('article').textContent).toContain('Cancel booking');
  });

  it('history mode: completed and cancelled bookings, no Cancel button, with search and status filter', () => {
    const d = render('history');
    expect(d.text()).toContain('BK-000002');
    expect(d.text()).toContain('BK-000003');
    expect(d.text()).not.toContain('BK-000001');
    expect(d.text()).not.toContain('Cancel booking');

    d.type('input[type=search]', 'BK-000002');
    expect(d.text()).toContain('BK-000002');
    expect(d.text()).not.toContain('BK-000003');
  });

  it('cancel asks for confirmation, then shows a success flash', () => {
    const d = render('upcoming');
    d.q<HTMLButtonElement>('article button').click();
    d.fixture.detectChanges();
    ([...d.el.querySelectorAll<HTMLButtonElement>('[role=dialog] button')].find((b) => b.textContent!.includes('Cancel Booking')))!.click();
    const req = backend.expectOne(`${API_URL}/bookings/BK-000001/cancel`);
    req.flush(ok({ ...ROWS[0], status: 'cancelled' }));
    d.fixture.detectChanges();
    expect(d.text()).toContain('cancelled');
  });

  it('shows the API error if cancellation is rejected', () => {
    const d = render('upcoming');
    d.q<HTMLButtonElement>('article button').click();
    d.fixture.detectChanges();
    ([...d.el.querySelectorAll<HTMLButtonElement>('[role=dialog] button')].find((b) => b.textContent!.includes('Cancel Booking')))!.click();
    backend.expectOne(`${API_URL}/bookings/BK-000001/cancel`).flush(...fail('Cannot transition booking from "arrived" to "cancelled"', 409));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('Cannot transition booking');
  });

  it('shows an empty state and a link to book a visit', () => {
    const fixture = TestBed.createComponent(MyVisits);
    fixture.componentRef.setInput('mode', 'upcoming');
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/bookings`).flush(ok([]));
    fixture.detectChanges();
    const d = driver(fixture);
    expect(d.text()).toContain('no upcoming visits');
    expect(d.el.querySelector('a[href="/portal/book"]')).not.toBeNull();
  });
});
