import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../core/api/api';
import { MOCK_BRANCHES, MOCK_DOCTORS, MOCK_ROOMS } from '../../../mock/mock-data';
import { Branch } from '../../../models';
import { BranchList } from './branch-list';

const ok = <T>(data: T) => ({ success: true, message: 'ok', data });

const manyBranches: Branch[] = Array.from({ length: 12 }, (_, i) => ({
  ...MOCK_BRANCHES[0],
  id: i + 1,
  name: i === 0 ? 'Kimhong Clinic' : `Branch ${i + 1}`,
  address: i === 5 ? 'Siem Reap' : 'Phnom Penh',
}));

describe('BranchList', () => {
  let backend: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BranchList],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function render(opts: { roomsFail?: boolean } = {}) {
    const fixture = TestBed.createComponent(BranchList);
    fixture.detectChanges();
    backend.expectOne(`${API_URL}/branches`).flush(ok(manyBranches));
    const rooms = backend.expectOne(`${API_URL}/rooms`);
    if (opts.roomsFail) rooms.flush({ success: false, message: 'x' }, { status: 500, statusText: 'Error' });
    else rooms.flush(ok(MOCK_ROOMS));
    backend.expectOne(`${API_URL}/doctors`).flush(ok(MOCK_DOCTORS));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll('tbody tr')];
    return { el, fixture, rows };
  }

  it('shows the first page of 10 and per-branch room/doctor counts', () => {
    const { rows } = render();
    expect(rows()).toHaveLength(10);
    const first = rows()[0].textContent!;
    expect(first).toContain('Kimhong Clinic');
    expect(first).toContain('#BR-001');
    // 3 seeded rooms and 2 doctors all belong to branch 1.
    const cells = [...rows()[0].querySelectorAll('td')].map((td) => td.textContent!.trim());
    expect(cells[5]).toBe('3');
    expect(cells[6]).toBe('2');
  });

  it('searches client-side and resets to page 1', () => {
    const { el, fixture, rows } = render();
    const input = el.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = 'siem';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(rows()).toHaveLength(1);
    expect(rows()[0].textContent).toContain('Branch 6');
  });

  it('pages to the remaining 2 branches', () => {
    const { el, fixture, rows } = render();
    const next = [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Next'))!;
    next.click();
    fixture.detectChanges();
    expect(rows()).toHaveLength(2);
  });

  it('still lists branches when the rooms request fails', () => {
    const { rows } = render({ roomsFail: true });
    expect(rows()).toHaveLength(10);
    expect(rows()[0].querySelectorAll('td')[5].textContent!.trim()).toBe('—');
  });
});
