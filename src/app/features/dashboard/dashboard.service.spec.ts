import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/api/api';
import { MOCK_BOOKINGS, MOCK_DOCTORS, MOCK_TIME_SLOTS } from '../../mock/mock-data';
import { Booking } from '../../models';
import { DashboardService } from './dashboard.service';

const DATE = '2026-09-05';
const ok = <T>(data: T) => ({ success: true, message: 'ok', data });

function signInAs(role: string) {
  sessionStorage.setItem('cras.accessToken', 'jwt');
  sessionStorage.setItem('cras.user', JSON.stringify({ id: 1, username: 'x', role: { id: 1, name: role } }));
}

describe('DashboardService', () => {
  let data: DashboardService;
  let backend: HttpTestingController;

  function setup(role: string) {
    localStorage.clear();
    sessionStorage.clear();
    signInAs(role);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    data = TestBed.inject(DashboardService);
    backend = TestBed.inject(HttpTestingController);
  }

  afterEach(() => backend.verify());

  describe('as admin, with the seeded 2026-09-05 data', () => {
    beforeEach(() => {
      setup('admin');
      data.load(DATE);
      backend.expectOne(`${API_URL}/time-slots?appointmentDate=${DATE}`).flush(ok(MOCK_TIME_SLOTS));
      backend.expectOne(`${API_URL}/bookings?appointmentDate=${DATE}`).flush(ok(MOCK_BOOKINGS));
      backend.expectOne(`${API_URL}/doctors`).flush(ok(MOCK_DOCTORS));
    });

    it('loads the day and computes occupancy like the report API (1 booked of 3)', () => {
      expect(data.loading()).toBe(false);
      expect(data.occupancy()).toEqual({ occupied: 1, total: 3, rate: 33.3 });
    });

    it('counts doctors on duty against all active doctors', () => {
      // dr.visal has a booked slot, dr.dara an available one; both active.
      expect(data.doctorsOnDuty().onDuty.map((d) => d.id)).toEqual([3, 4]);
      expect(data.doctorsOnDuty().totalActive).toBe(2);
    });

    it('check-in PUTs to the API and replaces the booking with the response', () => {
      data.checkIn('BK-000001');
      const req = backend.expectOne(`${API_URL}/bookings/BK-000001/check-in`);
      expect(req.request.method).toBe('PUT');
      const arrived: Booking = { ...MOCK_BOOKINGS[0], status: 'arrived' };
      req.flush(ok(arrived));

      expect(data.bookings()[0].status).toBe('arrived');
      expect(data.busyBookingId()).toBeNull();
    });

    it('shows the API error when a transition is rejected', () => {
      data.complete('BK-000001');
      backend
        .expectOne(`${API_URL}/bookings/BK-000001/complete`)
        .flush(
          { success: false, message: 'Cannot transition booking from "confirmed" to "completed"' },
          { status: 409, statusText: 'Conflict' },
        );

      expect(data.actionError()).toContain('Cannot transition booking');
      expect(data.bookings()[0].status).toBe('confirmed');
    });
  });

  it('as a doctor, skips the booking and doctor lists (the API forbids them)', () => {
    setup('doctor');
    data.load(DATE);
    backend.expectOne(`${API_URL}/time-slots?appointmentDate=${DATE}`).flush(ok(MOCK_TIME_SLOTS));
    backend.expectNone(`${API_URL}/bookings?appointmentDate=${DATE}`);
    backend.expectNone(`${API_URL}/doctors`);

    expect(data.bookings()).toEqual([]);
    expect(data.doctorsOnDuty().totalActive).toBe(2);
  });

  it('reports a load failure', () => {
    setup('admin');
    data.load(DATE);
    backend.expectOne(`${API_URL}/time-slots?appointmentDate=${DATE}`).error(new ProgressEvent('error'), { status: 0 });
    backend.match(() => true); // forkJoin abandons the sibling requests once one fails

    expect(data.error()).toContain('Cannot reach the server');
  });
});
