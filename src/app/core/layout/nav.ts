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
  LucideStethoscope,
  LucideUsers,
} from '@lucide/angular';
import { RoleName } from '../../models';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  roles: RoleName[];
}

export interface NavGroup {
  title: string | null;
  items: NavItem[];
}

/** Everyone who uses the staff area; patients have their own portal (see PatientLayout). */
const ALL: RoleName[] = ['admin', 'receptionist', 'doctor'];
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
      { label: 'Booking Tracking', path: '/bookings', icon: LucideChartColumn, roles: STAFF },
      { label: 'Patient Check-In', path: '/check-in', icon: LucideClipboardCheck, roles: STAFF },
    ],
  },
  {
    title: 'Clinic Management',
    items: [
      { label: 'Users & Staff', path: '/users', icon: LucideUsers, roles: ['admin'] },
      { label: 'Doctors & Depts', path: '/doctors', icon: LucideStethoscope, roles: ['admin'] },
      { label: 'Rooms', path: '/rooms', icon: LucideDoorClosed, roles: ['admin'] },
      { label: 'Branches', path: '/branches', icon: LucideHospital, roles: ['admin'] },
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

export function navFor(role: RoleName): NavGroup[] {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0,
  );
}
