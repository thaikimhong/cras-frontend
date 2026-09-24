import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/api/api';
import { Booking } from '../../models';
import { driver, ok, setupPage } from '../../../testing/helpers';
import { PatientHistory } from './patient-history';

const DEFAULT_SLOT: Booking['slot'] = {
  id: 1,
  doctor: { id: 3, fullName: 'Dr. Visal Sok' },
  department: { id: 1, name: 'General Medicine' },
  room: { id: 1, roomNumber: 'Room 101' },
  branch: { id: 1, name: 'Kimhong Clinic' },
  appointmentDate: '2026-09-01',
  startTime: '09:00:00',
  endTime: '09:20:00',
};

function booking(overrides: Partial<Booking> & { id: string }): Booking {
  return {
    patient: { id: 1, username: 'mony', fullName: 'Mony Heng', tel: '012345678' },
    slot: DEFAULT_SLOT,
    status: 'completed',
    complaintNotes: 'Fever',
    payment: null,
    createdAt: '2026-08-30T00:00:00.000Z',
    updatedAt: '2026-08-30T00:00:00.000Z',
    ...overrides,
  };
}

describe('PatientHistory', () => {
  let backend: import('@angular/common/http/testing').HttpTestingController;

  beforeEach(async () => {
    ({ backend } = await setupPage(PatientHistory));
  });
  afterEach(() => backend.verify());

  function render(patientId?: string) {
    const fixture = TestBed.createComponent(PatientHistory);
    if (patientId !== undefined) fixture.componentRef.setInput('patientId', patientId);
    fixture.detectChanges();
    return { fixture, ...driver(fixture) };
  }

  it('groups bookings by patient and shows a searchable list', () => {
    const d = render();
    backend
      .expectOne((r) => r.url === `${API_URL}/bookings`)
      .flush(
        ok([
          booking({ id: 'BK-000001', status: 'completed' }),
          booking({ id: 'BK-000002', status: 'no_show', slot: { ...DEFAULT_SLOT, appointmentDate: '2026-09-10' } }),
          booking({ id: 'BK-000003', patient: { id: 2, username: 'sophea', fullName: 'Sophea Chan', tel: '098765432' } }),
        ]),
      );
    d.fixture.detectChanges();

    expect(d.text()).toContain('Mony Heng');
    expect(d.text()).toContain('2 visits');
    expect(d.text()).toContain('Sophea Chan');
    expect(d.text()).toContain('1 visit');
  });

  it('filters the patient list by name, username, or phone', () => {
    const d = render();
    backend
      .expectOne((r) => r.url === `${API_URL}/bookings`)
      .flush(ok([booking({ id: 'BK-000001' }), booking({ id: 'BK-000002', patient: { id: 2, username: 'sophea', fullName: 'Sophea Chan', tel: '098765432' } })]));
    d.fixture.detectChanges();

    d.type('input[type=search]', '098765432');
    expect(d.text()).toContain('Sophea Chan');
    expect(d.text()).not.toContain('Mony Heng');
  });

  it('selecting a patient shows their visit history and stats', () => {
    const d = render();
    backend
      .expectOne((r) => r.url === `${API_URL}/bookings`)
      .flush(
        ok([
          booking({ id: 'BK-000001', status: 'completed' }),
          booking({ id: 'BK-000002', status: 'no_show' }),
          booking({ id: 'BK-000003', status: 'cancelled' }),
        ]),
      );
    d.fixture.detectChanges();

    d.q<HTMLButtonElement>('button').click();
    d.fixture.detectChanges();

    expect(d.text()).toContain('Mony Heng');
    expect(d.text()).toContain('BK-000001');
    expect(d.text()).toContain('BK-000002');
    expect(d.text()).toContain('BK-000003');
    expect(d.text()).toContain('Fever');
  });

  it('deep-links straight into a patient via the patientId input', () => {
    const d = render('1');
    const req = backend.expectOne((r) => r.url === `${API_URL}/bookings`);
    expect(req.request.params.get('patientId')).toBe('1');
    req.flush(ok([booking({ id: 'BK-000001' })]));
    d.fixture.detectChanges();

    expect(d.text()).toContain('Mony Heng');
    expect(d.text()).toContain('Back to search');
  });

  it('"Back to search" clears the selection and reloads the full list', () => {
    const d = render('1');
    backend.expectOne((r) => r.url === `${API_URL}/bookings`).flush(ok([booking({ id: 'BK-000001' })]));
    d.fixture.detectChanges();

    d.q<HTMLButtonElement>('button').click(); // "Back to search"
    d.fixture.detectChanges();

    const reload = backend.expectOne((r) => r.url === `${API_URL}/bookings`);
    expect(reload.request.params.has('patientId')).toBe(false);
    reload.flush(ok([booking({ id: 'BK-000001' })]));
    d.fixture.detectChanges();

    expect(d.text()).not.toContain('Back to search');
    expect(d.q('input[type=search]')).toBeTruthy();
    expect(d.text()).toContain('Mony Heng');
  });
});
