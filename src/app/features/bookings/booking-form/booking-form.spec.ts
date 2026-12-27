import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/api/api';
import { MOCK_BOOKINGS, MOCK_TIME_SLOTS, MOCK_USERS } from '../../../mock/mock-data';
import { TimeSlot } from '../../../models';
import { driver, fail, ok, setupPage } from '../../../../testing/helpers';
import { BookingForm } from './booking-form';

const open: TimeSlot[] = [
  { ...MOCK_TIME_SLOTS[2], id: 11, appointmentDate: '2099-01-02' },
  { ...MOCK_TIME_SLOTS[2], id: 12, appointmentDate: '2099-01-02', startTime: '10:20:00', endTime: '10:40:00' },
  { ...MOCK_TIME_SLOTS[2], id: 13, appointmentDate: '2099-01-03' },
];
const patients = MOCK_USERS.filter((u) => u.role.name === 'patient');

describe('BookingForm', () => {
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  async function render(role: string, opts: { slots?: TimeSlot[]; slotId?: string } = {}) {
    sessionStorage.setItem('cras.accessToken', 'jwt');
    sessionStorage.setItem('cras.user', JSON.stringify({ id: 5, username: 'x', role: { id: 1, name: role } }));
    ({ backend, navigate } = await setupPage(BookingForm));
    const fixture = TestBed.createComponent(BookingForm);
    if (opts.slotId) fixture.componentRef.setInput('slotId', opts.slotId);
    fixture.detectChanges();
    const req = backend.expectOne((r) => r.url === `${API_URL}/time-slots`);
    expect(req.request.params.get('status')).toBe('available');
    req.flush(ok(opts.slots ?? open));
    return { fixture, ...driver(fixture) };
  }

  describe('as a patient', () => {
    it('has no patient field and never sends patientId', async () => {
      const d = await render('patient');
      backend.expectNone((r) => r.url.startsWith(`${API_URL}/users`));
      d.fixture.detectChanges();
      expect(d.el.querySelector('#patientId')).toBeNull();

      d.select('#doctorId', '4');
      expect(d.q<HTMLSelectElement>('#date').value).toBe('2099-01-02');
      expect(d.q<HTMLSelectElement>('#slotId').options.length).toBe(3); // placeholder + 2 times
      d.select('#slotId', '12');
      d.type('#complaintNotes', ' Skin rash ');
      d.submit();

      const req = backend.expectOne((r) => r.method === 'POST');
      expect(req.request.body).toEqual({ slotId: 12, complaintNotes: 'Skin rash' });
      req.flush(ok({ ...MOCK_BOOKINGS[0], id: 'BK-000002' }));
      expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('shows the API conflict when the slot was just taken', async () => {
      const d = await render('patient');
      d.fixture.detectChanges();
      d.select('#doctorId', '4');
      d.select('#slotId', '11');
      d.submit();
      backend.expectOne((r) => r.method === 'POST').flush(...fail('The selected time slot is no longer available', 409));
      d.fixture.detectChanges();
      expect(d.q('[role=alert]').textContent).toContain('no longer available');
    });

    it('explains when there are no open slots', async () => {
      const d = await render('patient', { slots: [] });
      d.fixture.detectChanges();
      expect(d.text()).toContain('no open time slots');
    });
  });

  describe('as staff', () => {
    it('admin: lists active patients from /users and sends patientId', async () => {
      const d = await render('admin');
      const users = backend.expectOne((r) => r.url === `${API_URL}/users`);
      expect(users.request.params.get('roleId')).toBe('4');
      expect(users.request.params.get('isActive')).toBe('true');
      users.flush(ok({ data: patients, total: 2, page: 1, limit: 100 }));
      d.fixture.detectChanges();

      d.submit();
      expect(d.text()).toContain('Choose the patient');
      backend.expectNone((r) => r.method === 'POST');

      d.select('#patientId', '6');
      d.select('#doctorId', '4');
      d.select('#slotId', '11');
      expect(d.text()).toContain('For Sophea Nuon');
      d.submit();
      const req = backend.expectOne((r) => r.method === 'POST');
      expect(req.request.body).toEqual({ slotId: 11, patientId: 6 });
      req.flush(ok({ ...MOCK_BOOKINGS[0], id: 'BK-000002' }));
      expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('receptionist: patients come from existing bookings (no /users call)', async () => {
      const d = await render('receptionist');
      backend.expectNone((r) => r.url.startsWith(`${API_URL}/users`));
      backend.expectOne((r) => r.url === `${API_URL}/bookings`).flush(ok(MOCK_BOOKINGS));
      d.fixture.detectChanges();
      expect(d.q<HTMLSelectElement>('#patientId').options.length).toBe(2); // placeholder + Mony Heng
      expect(d.text()).toContain('patients who have booked before');
    });

    it('?slotId= preselects the doctor, date and time', async () => {
      const d = await render('admin', { slotId: '13' });
      backend.expectOne((r) => r.url === `${API_URL}/users`).flush(ok({ data: patients, total: 2, page: 1, limit: 100 }));
      d.fixture.detectChanges();
      expect(d.q<HTMLSelectElement>('#doctorId').value).toBe('4');
      expect(d.q<HTMLSelectElement>('#date').value).toBe('2099-01-03');
      expect(d.q<HTMLSelectElement>('#slotId').value).toBe('13');
    });
  });
});
