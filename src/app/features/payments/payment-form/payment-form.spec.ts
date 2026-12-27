import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS, MOCK_PAYMENTS } from '../../../mock/mock-data';
import { Booking } from '../../../models';
import { driver, ok, setupPage } from '../../../../testing/helpers';
import { PaymentForm } from './payment-form';

const unpaidBooking: Booking = { ...MOCK_BOOKINGS[0], id: 'BK-000002', payment: null };

describe('PaymentForm', () => {
  let backend: HttpTestingController;

  beforeEach(async () => ({ backend } = await setupPage(PaymentForm)));
  afterEach(() => backend.verify());

  function render(inputs: Record<string, string>) {
    const fixture = TestBed.createComponent(PaymentForm);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('create: offers only bookings without a payment, preselects ?bookingId and POSTs', () => {
    const d = render({ bookingId: 'BK-000002' });
    backend.expectOne(`${API_URL}/bookings`).flush(ok([MOCK_BOOKINGS[0], unpaidBooking, { ...unpaidBooking, id: 'BK-000003', status: 'cancelled' }]));
    d.fixture.detectChanges();
    expect(d.q<HTMLSelectElement>('#bookingId').options.length).toBe(2); // placeholder + BK-000002
    expect(d.q<HTMLSelectElement>('#bookingId').value).toBe('BK-000002');

    d.type('#amount', '12.5');
    d.select('#paymentMethod', 'cash');
    expect(d.text()).toContain('$12.50');
    d.submit();
    const req = backend.expectOne((r) => r.method === 'POST');
    expect(req.request.body).toEqual({ bookingId: 'BK-000002', amount: 12.5, paymentStatus: 'paid', paymentMethod: 'cash' });
    req.flush(ok({ ...MOCK_PAYMENTS[0], id: 2, bookingId: 'BK-000002', amount: '12.50' }));
  });

  it('rejects an amount with more than 2 decimals', () => {
    const d = render({});
    backend.expectOne(`${API_URL}/bookings`).flush(ok([unpaidBooking]));
    d.fixture.detectChanges();
    d.select('#bookingId', 'BK-000002');
    d.type('#amount', '1.234');
    d.submit();
    expect(d.text()).toContain('at most 2 decimals');
    backend.expectNone((r) => r.method === 'POST');
  });

  it('edit: PUTs with nulls for cleared fields', () => {
    const d = render({ id: '1' });
    backend.expectOne(`${API_URL}/payments/1`).flush(ok(MOCK_PAYMENTS[0]));
    backend.expectOne(`${API_URL}/bookings/BK-000001`).flush(ok(MOCK_BOOKINGS[0]));
    d.fixture.detectChanges();
    d.type('#transactionRef', '');
    d.submit();
    const req = backend.expectOne((r) => r.method === 'PUT' && r.url === `${API_URL}/payments/1`);
    expect(req.request.body).toEqual({ amount: 15, paymentMethod: 'qr', transactionRef: null, description: 'Payment completed via QR' });
    req.flush(ok(MOCK_PAYMENTS[0]));
  });

  it('refund from the summary card makes the form read-only', () => {
    const d = render({ id: '1' });
    backend.expectOne(`${API_URL}/payments/1`).flush(ok(MOCK_PAYMENTS[0]));
    backend.expectOne(`${API_URL}/bookings/BK-000001`).flush(ok(MOCK_BOOKINGS[0]));
    d.fixture.detectChanges();
    [...d.el.querySelectorAll('aside button')].find((b) => b.textContent!.includes('Refund'))!.dispatchEvent(new Event('click'));
    const req = backend.expectOne(`${API_URL}/payments/1/status`);
    expect(req.request.body).toEqual({ paymentStatus: 'refunded' });
    req.flush(ok({ ...MOCK_PAYMENTS[0], paymentStatus: 'refunded' }));
    d.fixture.detectChanges();
    expect(d.text()).toContain('can no longer be changed');
    expect(d.el.querySelector('button[type=submit]')).toBeNull();
    expect(d.q<HTMLInputElement>('#amount').disabled).toBe(true);
  });
});
