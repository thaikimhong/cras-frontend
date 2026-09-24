import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { AuthLayout } from './core/layout/auth-layout/auth-layout';
import { AppLayout } from './core/layout/app-layout/app-layout';
import { PatientLayout } from './core/layout/patient-layout/patient-layout';
import { NAV_GROUPS } from './core/layout/nav';

const placeholder = () => import('./features/placeholder/placeholder').then((m) => m.Placeholder);
const branchForm = () => import('./features/branches/branch-form/branch-form').then((m) => m.BranchForm);
const doctorForm = () => import('./features/doctors/doctor-form/doctor-form').then((m) => m.DoctorForm);
const departmentForm = () =>
  import('./features/departments/department-form/department-form').then((m) => m.DepartmentForm);
const userForm = () => import('./features/users/user-form/user-form').then((m) => m.UserForm);
const roomForm = () => import('./features/rooms/room-form/room-form').then((m) => m.RoomForm);
const slotForm = () => import('./features/schedules/slot-form/slot-form').then((m) => m.SlotForm);
const myVisits = () => import('./features/portal/my-visits/my-visits').then((m) => m.MyVisits);
const paymentForm = () => import('./features/payments/payment-form/payment-form').then((m) => m.PaymentForm);

/** Sidebar paths that already have a real page. */
const BUILT = new Set(['/dashboard', '/branches', '/doctors', '/users', '/rooms', '/schedules', '/bookings', '/payments', '/reports', '/patient-history']);

/** Sidebar pages that don't have a design yet. */
const pendingPages: Routes = NAV_GROUPS.flatMap((g) => g.items)
  .filter((item) => !BUILT.has(item.path))
  .map((item) => ({
    path: item.path.slice(1),
    title: `${item.label} · CRAS`,
    canActivate: [roleGuard(item.roles)],
    loadComponent: placeholder,
  }));

export const routes: Routes = [
  // Angular still activates a parent shell route with an empty path even when
  // none of its children match the leftover URL (rendering a blank outlet) —
  // it does not fall through to the catch-all redirect below. So the bare-root
  // redirect to the public portal must come before AuthLayout's own `path: ''`.
  { path: '', pathMatch: 'full', redirectTo: 'portal' },
  {
    path: '',
    component: AuthLayout,
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        title: 'Login · CRAS',
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'register',
        title: 'Create Account · CRAS',
        loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
      },
    ],
  },
  {
    // Patient portal: top navigation, public (no login required). Signed-in
    // patients get their own data; anonymous visitors see a sign-in prompt
    // on pages that need it (see `isUnauthorized`).
    path: 'portal',
    component: PatientLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'book' },
      {
        path: 'book',
        title: 'Book a Visit · CRAS',
        loadComponent: () => import('./features/portal/book-visit/book-visit').then((m) => m.BookVisit),
      },
      { path: 'bookings', title: 'My Bookings · CRAS', data: { mode: 'upcoming' }, loadComponent: myVisits },
      { path: 'history', title: 'Visit History · CRAS', data: { mode: 'history' }, loadComponent: myVisits },
      {
        path: 'profile',
        title: 'My Profile · CRAS',
        loadComponent: () => import('./features/portal/profile/profile').then((m) => m.Profile),
      },
    ],
  },
  {
    // Staff area (sidebar). Patients are sent to the portal.
    path: '',
    component: AppLayout,
    canActivate: [authGuard, roleGuard(['admin', 'receptionist', 'doctor'])],
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard · CRAS',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'branches',
        canActivate: [roleGuard(['admin'])],
        children: [
          {
            path: '',
            title: 'Branches · CRAS',
            loadComponent: () => import('./features/branches/branch-list/branch-list').then((m) => m.BranchList),
          },
          { path: 'new', title: 'Create Branch · CRAS', loadComponent: branchForm },
          { path: ':id/edit', title: 'Edit Branch · CRAS', loadComponent: branchForm },
        ],
      },
      {
        // "Doctors & Depts": departments live under /doctors so the sidebar item stays highlighted.
        path: 'doctors',
        canActivate: [roleGuard(['admin'])],
        children: [
          {
            path: '',
            title: 'Doctors · CRAS',
            loadComponent: () => import('./features/doctors/doctor-list/doctor-list').then((m) => m.DoctorList),
          },
          { path: 'new', title: 'Create Doctor · CRAS', loadComponent: doctorForm },
          {
            path: 'departments',
            title: 'Departments · CRAS',
            loadComponent: () =>
              import('./features/departments/department-list/department-list').then((m) => m.DepartmentList),
          },
          { path: 'departments/new', title: 'Create Department · CRAS', loadComponent: departmentForm },
          { path: 'departments/:id/edit', title: 'Edit Department · CRAS', loadComponent: departmentForm },
          { path: ':id/edit', title: 'Edit Doctor · CRAS', loadComponent: doctorForm },
        ],
      },
      {
        path: 'users',
        canActivate: [roleGuard(['admin'])],
        children: [
          {
            path: '',
            title: 'Users & Staff · CRAS',
            loadComponent: () => import('./features/users/user-list/user-list').then((m) => m.UserList),
          },
          { path: 'new', title: 'Create User · CRAS', loadComponent: userForm },
          { path: ':id/edit', title: 'Edit User · CRAS', loadComponent: userForm },
        ],
      },
      {
        path: 'rooms',
        canActivate: [roleGuard(['admin'])],
        children: [
          {
            path: '',
            title: 'Rooms · CRAS',
            loadComponent: () => import('./features/rooms/room-list/room-list').then((m) => m.RoomList),
          },
          { path: 'new', title: 'Create Room · CRAS', loadComponent: roomForm },
          { path: ':id/edit', title: 'Edit Room · CRAS', loadComponent: roomForm },
        ],
      },
      {
        // Reads: any staff role + doctors (own slots). Writes: admin/receptionist.
        path: 'schedules',
        canActivate: [roleGuard(['admin', 'receptionist', 'doctor'])],
        children: [
          {
            path: '',
            title: 'Schedules & Slots · CRAS',
            loadComponent: () => import('./features/schedules/slot-list/slot-list').then((m) => m.SlotList),
          },
          { path: 'new', title: 'Create Time Slot · CRAS', canActivate: [roleGuard(['admin', 'receptionist'])], loadComponent: slotForm },
          { path: ':id/edit', title: 'Edit Time Slot · CRAS', canActivate: [roleGuard(['admin', 'receptionist'])], loadComponent: slotForm },
        ],
      },
      {
        path: 'bookings',
        canActivate: [roleGuard(['admin', 'receptionist'])],
        children: [
          {
            path: '',
            title: 'Booking Tracking · CRAS',
            loadComponent: () => import('./features/bookings/booking-list/booking-list').then((m) => m.BookingList),
          },
          {
            // POST /bookings on behalf of a patient (patients book in the portal).
            path: 'new',
            title: 'New Booking · CRAS',
            loadComponent: () => import('./features/bookings/booking-form/booking-form').then((m) => m.BookingForm),
          },
        ],
      },
      {
        path: 'payments',
        canActivate: [roleGuard(['admin', 'receptionist'])],
        children: [
          {
            path: '',
            title: 'Payments · CRAS',
            loadComponent: () => import('./features/payments/payment-list/payment-list').then((m) => m.PaymentList),
          },
          { path: 'new', title: 'Record Payment · CRAS', loadComponent: paymentForm },
          { path: ':id/edit', title: 'Payment · CRAS', loadComponent: paymentForm },
        ],
      },
      {
        path: 'reports',
        title: 'Reports · CRAS',
        canActivate: [roleGuard(['admin'])],
        loadComponent: () => import('./features/reports/reports').then((m) => m.Reports),
      },
      {
        path: 'patient-history',
        title: 'Patient History · CRAS',
        canActivate: [roleGuard(['admin', 'receptionist'])],
        loadComponent: () => import('./features/patient-history/patient-history').then((m) => m.PatientHistory),
      },
      ...pendingPages,
    ],
  },
  { path: '**', redirectTo: 'portal' },
];
