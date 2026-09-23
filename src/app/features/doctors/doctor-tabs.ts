import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Doctors | Departments switcher shared by both list pages under "Doctors & Depts". */
@Component({
  selector: 'app-doctor-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="flex gap-1 border-b border-slate-200" aria-label="Doctors and departments">
      <a
        routerLink="/doctors"
        [routerLinkActiveOptions]="{ exact: true }"
        routerLinkActive="!border-brand-600 !text-brand-700"
        class="-mb-px border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        Doctors
      </a>
      <a
        routerLink="/doctors/departments"
        [routerLinkActiveOptions]="{ exact: true }"
        routerLinkActive="!border-brand-600 !text-brand-700"
        class="-mb-px border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        Departments
      </a>
    </nav>
  `,
})
export class DoctorTabs {}
