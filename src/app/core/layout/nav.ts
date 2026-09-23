import {
  LucideCalendarDays,
  type LucideIcon,
  LucideChartColumn,
  LucideChartNoAxesColumn,
  LucideClipboardCheck,
  LucideCreditCard,
  LucideDoorClosed,
  LucideHospital,
  LucideLayoutDashboard,
  LucideShieldCheck,
  LucideStethoscope,
  LucideUsers,
  LucideUserRound,
} from '@lucide/angular';
import { RoleName } from '../../models';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  /** Roles allowed to see the item — mirrors the backend's authorizeRoles() on the matching API. */
  roles: RoleName[];
}

export interface NavGroup {
  title: string | null;
  items: NavItem[];
}

const ALL: RoleName[] = ['admin', 'receptionist', 'doctor', 'patient'];
const STAFF: RoleName[] = ['admin', 'receptionist'];

export const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [{ label: 'Dashboard', path: '/dashboard', icon: LucideLayoutDashboard, roles: ALL }],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Schedules & Slots', path: '/schedules', icon: LucideCalendarDays, roles: [...STAFF, 'doctor'] },
      { label: 'Booking Tracking', path: '/bookings', icon: LucideChartColumn, roles: [...STAFF, 'patient'] },
      { label: 'Patient Check-In', path: '/check-in', icon: LucideClipboardCheck, roles: STAFF },
    ],
  },
  {
    title: 'Clinic Management',
    items: [
      { label: 'Users & Staff', path: '/users', icon: LucideUsers, roles: ['admin'] },
      { label: 'Doctors & Depts', path: '/doctors', icon: LucideStethoscope, roles: ['admin'] },
      { label: 'Patients', path: '/patients', icon: LucideUserRound, roles: ['admin'] },
      { label: 'Rooms', path: '/rooms', icon: LucideDoorClosed, roles: ['admin'] },
      { label: 'Branches', path: '/branches', icon: LucideHospital, roles: ['admin'] },
      { label: 'Roles & Permissions', path: '/roles', icon: LucideShieldCheck, roles: ['admin'] },
    ],
  },
  {
    title: 'Finance',
    items: [{ label: 'Payments', path: '/payments', icon: LucideCreditCard, roles: STAFF }],
  },
  {
    title: 'Analytics',
    items: [{ label: 'Reports', path: '/reports', icon: LucideChartNoAxesColumn, roles: ['admin'] }],
  },
];

export const ROLE_TITLES: Record<RoleName, string> = {
  admin: 'System Administrator',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  patient: 'Patient',
};

/** The groups/items a given role may see, with empty groups dropped. */
export function navFor(role: RoleName): NavGroup[] {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0,
  );
}
