import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { AuthLayout } from './core/layout/auth-layout/auth-layout';
import { AppLayout } from './core/layout/app-layout/app-layout';
import { NAV_GROUPS } from './core/layout/nav';

const placeholder = () => import('./features/placeholder/placeholder').then((m) => m.Placeholder);
const branchForm = () => import('./features/branches/branch-form/branch-form').then((m) => m.BranchForm);
const doctorForm = () => import('./features/doctors/doctor-form/doctor-form').then((m) => m.DoctorForm);
const departmentForm = () =>
  import('./features/departments/department-form/department-form').then((m) => m.DepartmentForm);
const userForm = () => import('./features/users/user-form/user-form').then((m) => m.UserForm);

/** Sidebar paths that already have a real page. */
const BUILT = new Set(['/dashboard', '/branches', '/doctors', '/users']);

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
    ],
  },
  {
    path: '',
    component: AppLayout,
    canActivate: [authGuard],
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
      ...pendingPages,
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
