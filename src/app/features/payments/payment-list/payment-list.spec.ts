import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS, MOCK_PAYMENTS } from '../../../mock/mock-data';
import { Booking } from '../../../models';
import { driver, ok, setupPage } from '../../../../testing/helpers';
import { PaymentList } from './payment-list';

const rows: Booking[] = [
  MOCK_BOOKINGS[0], // paid $15, QR
  { ...MOCK_BOOKINGS[0], id: 'BK-000002', payment: { id: 2, paymentStatus: 'unpaid', amount: '20.00' } },
  { ...MOCK_BOOKINGS[0], id: 'BK-000003', payment: null },
  { ...MOCK_BOOKINGS[0], id: 'BK-000004', payment: null, status: 'cancelled' },
];
const payments = [MOCK_PAYMENTS[0], { ...MOCK_PAYMENTS[0], id: 2, paymentStatus: 'unpaid' as const, amount: '20.00', paymentMethod: null, transactionRef: null }];

describe('PaymentList', () => {
  let backend: HttpTestingController;

  beforeEach(async () => ({ backend } = await setupPage(PaymentList)));
  afterEach(() => backend.verify());

  function render() {
    const fixture = TestBed.createComponent(PaymentList);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/bookings`).flush(ok(rows));
    // One upfront GET /payments call replaces the old per-row GET /payments/:id workaround.
    backend.expectOne(`${API_URL}/payments`).flush(ok(payments));
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('summarises collected, outstanding and awaiting-invoice amounts', () => {
    const d = render();
    expect(d.text()).toContain('$15.00');
    expect(d.text()).toContain('$20.00 outstanding');
    expect(d.text()).toContain('Awaiting Invoice (1)'); // cancelled booking excluded
    expect(d.text()).toContain('QR Payment');
  });

  it('offers Record Payment only for active bookings without one', () => {
    const d = render();
    const rowsEl = d.el.querySelectorAll('tbody tr');
    expect(rowsEl[2].textContent).toContain('Record Payment');
    expect(rowsEl[3].textContent).not.toContain('Record Payment');
  });

  it('filters by payment method, made possible by the new GET /payments endpoint', () => {
    const d = render();
    expect(d.el.querySelectorAll('tbody tr')).toHaveLength(4);
    d.select('select[aria-label="Filter by payment method"]', 'qr');
    // Only the QR-paid booking remains; the unpaid (no method set) and no-payment rows drop out.
    expect(d.el.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(d.text()).toContain('BK-000001');
  });

  it('mark paid after confirmation', () => {
    const d = render();
    [...d.el.querySelectorAll('tbody tr')[1].querySelectorAll('button')].find((b) => b.textContent!.includes('Mark Paid'))!.click();
    d.fixture.detectChanges();
    [...d.el.querySelectorAll('[role=dialog] button')].find((b) => b.textContent!.includes('Mark Paid'))!.dispatchEvent(new Event('click'));
    const req = backend.expectOne(`${API_URL}/payments/2/status`);
    expect(req.request.body).toEqual({ paymentStatus: 'paid' });
    req.flush(ok({ ...MOCK_PAYMENTS[0], id: 2, paymentStatus: 'paid', amount: '20.00' }));
    d.fixture.detectChanges();
    expect(d.text()).toContain('$35.00');
  });
});
