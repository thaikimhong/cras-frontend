import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/api/api';
import {
  MOCK_DEPARTMENT_REPORT,
  MOCK_DEPARTMENTS,
  MOCK_DOCTORS,
  MOCK_DOCTOR_REPORT,
  MOCK_NO_SHOW,
  MOCK_OCCUPANCY,
  MOCK_STATUS_SUMMARY,
  MOCK_TREND,
} from '../../mock/mock-data';
import { driver, fail, ok, setupPage } from '../../../testing/helpers';
import { Reports } from './reports';

describe('Reports', () => {
  let backend: HttpTestingController;

  beforeEach(async () => ({ backend } = await setupPage(Reports)));
  afterEach(() => backend.verify());

  const report = (path: string): TestRequest => backend.expectOne((r) => r.url === `${API_URL}/reports${path}`);

  function flushRun(trend = MOCK_TREND) {
    const reqs = {
      occupancy: report('/occupancy'),
      noShow: report('/no-show'),
      trend: report('/appointments/trend'),
      statusSummary: report('/appointments/status-summary'),
      doctors: report('/doctors'),
      departments: report('/departments'),
    };
    reqs.occupancy.flush(ok(MOCK_OCCUPANCY));
    reqs.noShow.flush(ok(MOCK_NO_SHOW));
    reqs.trend.flush(ok(trend));
    reqs.statusSummary.flush(ok(MOCK_STATUS_SUMMARY));
    reqs.doctors.flush(ok(MOCK_DOCTOR_REPORT));
    reqs.departments.flush(ok(MOCK_DEPARTMENT_REPORT));
    return reqs;
  }

  function render() {
    const fixture = TestBed.createComponent(Reports);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/departments`).flush(ok(MOCK_DEPARTMENTS));
    backend.expectOne(`${API_URL}/doctors`).flush(ok(MOCK_DOCTORS));
    const reqs = flushRun();
    fixture.detectChanges();
    return { fixture, reqs, ...driver(fixture) };
  }

  it('runs all six reports for this month on load and shows the headline figures', () => {
    const d = render();
    const params = d.reqs.occupancy.request.params;
    expect(params.get('fromDate')).toMatch(/^\d{4}-\d{2}-01$/);
    expect(params.get('toDate')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(d.reqs.trend.request.params.get('groupBy')).toBe('daily');
    expect(d.text()).toContain('33.33%');
    expect(d.text()).toContain('1 of 3 slots used');
    expect(d.el.querySelectorAll('tbody tr')).toHaveLength(6); // the report catalog
  });

  it('sends department/doctor filters, but never doctorId to /reports/doctors or /reports/departments', () => {
    const d = render();
    d.select('select[aria-label="Department"]', '1');
    d.select('select[aria-label="Doctor"]', '3');
    (([...d.el.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Apply')) as HTMLButtonElement).click();
    const reqs = flushRun();
    expect(reqs.noShow.request.params.get('departmentId')).toBe('1');
    expect(reqs.noShow.request.params.get('doctorId')).toBe('3');
    expect(reqs.statusSummary.request.params.get('doctorId')).toBe('3');
    expect(reqs.doctors.request.params.get('departmentId')).toBe('1');
    expect(reqs.doctors.request.params.has('doctorId')).toBe(false);
    expect(reqs.departments.request.params.get('departmentId')).toBe('1');
    expect(reqs.departments.request.params.has('doctorId')).toBe(false);
  });

  it('changing group-by re-runs only the trend report', () => {
    const d = render();
    d.select('select[aria-label="Group by"]', 'monthly');
    const req = report('/appointments/trend');
    expect(req.request.params.get('groupBy')).toBe('monthly');
    req.flush(ok([{ period: '2026-09', appointments: 7 }]));
    backend.expectNone(`${API_URL}/reports/occupancy`);
    d.fixture.detectChanges();
    expect(d.text()).toContain('7 appointments across 1 months');
  });

  it('refuses an inverted date range', () => {
    const d = render();
    d.q<HTMLInputElement>('input[aria-label="From date"]').value = '2026-09-30';
    d.q('input[aria-label="From date"]').dispatchEvent(new Event('change'));
    d.q<HTMLInputElement>('input[aria-label="To date"]').value = '2026-09-01';
    d.q('input[aria-label="To date"]').dispatchEvent(new Event('change'));
    d.fixture.detectChanges();
    expect(d.text()).toContain('start date must be on or before the end date');
    expect(d.q<HTMLButtonElement>('.btn-primary').disabled).toBe(true);
  });

  it('shows the API error (e.g. an invalid groupBy)', () => {
    const d = render();
    d.select('select[aria-label="Group by"]', 'weekly');
    report('/appointments/trend').flush(...fail('groupBy must be one of: daily, weekly, monthly, yearly', 400));
    d.fixture.detectChanges();
    expect(d.q('[role=alert]').textContent).toContain('groupBy must be one of');
  });

  it('trend chart labels the peak and summarises for screen readers', () => {
    const d = render();
    const chart = d.q('app-trend-chart [role=img]');
    expect(chart.getAttribute('aria-label')).toContain('1 in total; peak 1 in 2026-09-05');
  });

  it('status summary: viewing it shows the per-status counts', () => {
    const d = render();
    const view = [...d.el.querySelectorAll('tbody tr')[4].querySelectorAll('button')].find((b) => b.textContent!.trim() === 'View')!;
    view.click();
    d.fixture.detectChanges();
    expect(d.text()).toContain('Confirmed');
    expect(d.el.querySelector('app-booking-status-badge')).not.toBeNull();
  });

  it('doctor utilization: shows totalAppointments (added by the API update)', () => {
    const d = render();
    const view = [...d.el.querySelectorAll('tbody tr')[3].querySelectorAll('button')].find((b) => b.textContent!.trim() === 'View')!;
    view.click();
    d.fixture.detectChanges();
    const headerCells = [...d.el.querySelectorAll('table')[1].querySelectorAll('th')].map((th) => th.textContent!.trim());
    expect(headerCells).toContain('Appointments');
  });

  it('department workload: new report row loads and displays', () => {
    const d = render();
    const view = [...d.el.querySelectorAll('tbody tr')[5].querySelectorAll('button')].find((b) => b.textContent!.trim() === 'View')!;
    view.click();
    d.fixture.detectChanges();
    expect(d.text()).toContain('General Medicine');
    expect(d.text()).toContain('Dermatology');
  });
});
