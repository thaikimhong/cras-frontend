import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/api/api';
import { MOCK_BOOKINGS } from '../../mock/mock-data';
import { Booking } from '../../models';
import { fail, ok } from '../../../testing/helpers';
import { PortalService } from './portal.service';

const at = (id: string, date: string, time: string, status: Booking['status']): Booking => ({
  ...MOCK_BOOKINGS[0],
  id,
  status,
  slot: { ...MOCK_BOOKINGS[0].slot, appointmentDate: date, startTime: time },
});

describe('PortalService', () => {
  let service: PortalService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PortalService);
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  it('splits bookings into upcoming (active, today or later) and history, each sorted', () => {
    service.load();
    backend.expectOne(`${API_URL}/bookings`).flush(
      ok([
        at('BK-000003', '2099-01-03', '09:00:00', 'confirmed'),
        at('BK-000001', '2099-01-01', '09:00:00', 'completed'), // finished → history, even though future-dated
        at('BK-000002', '2099-01-02', '09:00:00', 'arrived'),
        at('BK-000004', '2020-01-01', '09:00:00', 'confirmed'), // past date, never checked in → history
      ]),
    );

    expect(service.upcoming().map((b) => b.id)).toEqual(['BK-000002', 'BK-000003']);
    expect(service.history().map((b) => b.id)).toEqual(['BK-000001', 'BK-000004']);
    expect(service.loaded()).toBe(true);
  });

  it('ensureLoaded only fetches once', () => {
    service.ensureLoaded();
    service.ensureLoaded();
    backend.expectOne(`${API_URL}/bookings`).flush(ok([]));
    service.ensureLoaded();
    backend.expectNone(`${API_URL}/bookings`);
  });

  it('reports the load error', () => {
    service.load();
    backend.expectOne(`${API_URL}/bookings`).flush(...fail('Database unavailable', 500));
    expect(service.error()).toContain('Database unavailable');
    expect(service.unauthorized()).toBe(false);
  });

  it('sets unauthorized (not error) on a 401, for anonymous portal visitors', () => {
    service.load();
    backend.expectOne(`${API_URL}/bookings`).flush(...fail('Authentication required', 401));
    expect(service.unauthorized()).toBe(true);
    expect(service.error()).toBeNull();
  });

  it('book() prepends the new booking to the list', async () => {
    const result = new Promise<Booking>((resolve) => service.book(3, 'Cough').subscribe(resolve));
    const req = backend.expectOne(`${API_URL}/bookings`);
    expect(req.request.body).toEqual({ slotId: 3, complaintNotes: 'Cough' });
    req.flush(ok(at('BK-000009', '2099-01-01', '09:00:00', 'confirmed')));
    await result;
    expect(service.bookings()[0].id).toBe('BK-000009');
  });

  it('cancel() replaces the booking with the API response', async () => {
    service.bookings.set([MOCK_BOOKINGS[0]]);
    const result = new Promise<Booking>((resolve) => service.cancel('BK-000001').subscribe(resolve));
    backend.expectOne(`${API_URL}/bookings/BK-000001/cancel`).flush(ok({ ...MOCK_BOOKINGS[0], status: 'cancelled' }));
    await result;
    expect(service.bookings()[0].status).toBe('cancelled');
  });

  it('reset() clears state so the next ensureLoaded() re-fetches', () => {
    service.bookings.set([MOCK_BOOKINGS[0]]);
    service.loaded.set(true);
    service.reset();
    expect(service.bookings()).toEqual([]);
    service.ensureLoaded();
    backend.expectOne(`${API_URL}/bookings`).flush(ok([]));
  });
});
