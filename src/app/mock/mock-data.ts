import {
  Booking,
  Branch,
  Department,
  DepartmentReportRow,
  Doctor,
  DoctorReportRow,
  NoShowReport,
  OccupancyReport,
  Payment,
  Role,
  Room,
  StatusSummaryReport,
  TimeSlot,
  TrendPoint,
  User,
} from '../models';

const CREATED = '2026-09-21T15:38:54.000Z';
const UPDATED = '2026-09-21T16:11:26.000Z';

export const MOCK_ROLES: Role[] = [
  { id: 1, name: 'admin' },
  { id: 2, name: 'receptionist' },
  { id: 3, name: 'doctor' },
  { id: 4, name: 'patient' },
];

export const MOCK_BRANCHES: Branch[] = [
  {
    id: 1,
    name: 'Kimhong Clinic',
    logo: 'https://clinic.com/logo.png',
    phone: '023999111',
    address: 'St. 252, Phnom Penh, Cambodia',
    description: 'Main clinic branch',
    createdAt: '2026-09-21T15:38:53.000Z',
  },
];

export const MOCK_DEPARTMENTS: Department[] = [
  { id: 1, name: 'General Medicine', description: 'General medical consultation' },
  { id: 2, name: 'Dermatology', description: 'Diagnosis and treatment of skin conditions' },
  { id: 3, name: 'Pediatrics', description: 'Medical care for children' },
];

const branchRef = { id: 1, name: 'Kimhong Clinic' };

export const MOCK_ROOMS: Room[] = [
  { id: 1, roomNumber: 'Room 101', floor: '1st Floor', description: 'General consultation room', branch: branchRef },
  { id: 2, roomNumber: 'Room 102', floor: '1st Floor', description: 'General consultation room', branch: branchRef },
  { id: 3, roomNumber: 'Room 201', floor: '2nd Floor', description: 'Specialist consultation room', branch: branchRef },
];

export const MOCK_USERS: User[] = [
  {
    id: 1, username: 'sothea', fullName: 'Sothea Chan', email: 'sothea@clinic.com', tel: '012111222',
    gender: 'male', dateOfBirth: '1988-04-12', specialization: null, isActive: true,
    role: MOCK_ROLES[0], branch: null, department: null, createdAt: CREATED, updatedAt: UPDATED,
  },
  {
    id: 2, username: 'bopha', fullName: 'Bopha Keo', email: 'bopha@clinic.com', tel: '012333444',
    gender: 'female', dateOfBirth: '1995-08-20', specialization: null, isActive: true,
    role: MOCK_ROLES[1], branch: branchRef, department: null, createdAt: CREATED, updatedAt: UPDATED,
  },
  {
    id: 3, username: 'dr.visal', fullName: 'Dr. Visal Sok', email: 'visal.sok@clinic.com', tel: '012555666',
    gender: 'male', dateOfBirth: '1982-11-05', specialization: 'General Practitioner', isActive: true,
    role: MOCK_ROLES[2], branch: branchRef, department: { id: 1, name: 'General Medicine' },
    createdAt: CREATED, updatedAt: UPDATED,
  },
  {
    id: 4, username: 'dr.dara', fullName: 'Dr. Dara Meak', email: 'dara.meak@clinic.com', tel: '012777888',
    gender: 'male', dateOfBirth: '1985-03-15', specialization: 'Dermatologist', isActive: true,
    role: MOCK_ROLES[2], branch: branchRef, department: { id: 2, name: 'Dermatology' },
    createdAt: CREATED, updatedAt: UPDATED,
  },
  {
    id: 5, username: 'mony', fullName: 'Mony Heng', email: 'mony@gmail.com', tel: '098111222',
    gender: 'male', dateOfBirth: '1998-06-25', specialization: null, isActive: true,
    role: MOCK_ROLES[3], branch: null, department: null, createdAt: CREATED, updatedAt: UPDATED,
  },
  {
    id: 6, username: 'sophea', fullName: 'Sophea Nuon', email: 'sophea@gmail.com', tel: '098333444',
    gender: 'female', dateOfBirth: '2001-01-10', specialization: null, isActive: true,
    role: MOCK_ROLES[3], branch: null, department: null, createdAt: CREATED, updatedAt: '2026-09-21T17:26:49.000Z',
  },
];

export const MOCK_DOCTORS: Doctor[] = MOCK_USERS.filter((u) => u.role.name === 'doctor').map((u) => ({
  id: u.id,
  username: u.username,
  fullName: u.fullName,
  email: u.email,
  tel: u.tel,
  gender: u.gender,
  dateOfBirth: u.dateOfBirth,
  specialization: u.specialization,
  isActive: u.isActive,
  branch: u.branch!,
  department: u.department!,
  description: u.id === 3 ? 'General medicine doctor' : 'Dermatology doctor',
  createdAt: u.createdAt,
  updatedAt: u.updatedAt,
}));

const bopha = { id: 2, username: 'bopha', fullName: 'Bopha Keo' };
const drVisal = { id: 3, username: 'dr.visal', fullName: 'Dr. Visal Sok' };
const drDara = { id: 4, username: 'dr.dara', fullName: 'Dr. Dara Meak' };

export const MOCK_TIME_SLOTS: TimeSlot[] = [
  {
    id: 1, doctor: drVisal, room: { id: 1, roomNumber: 'Room 101', branchId: 1 },
    appointmentDate: '2026-09-05', startTime: '09:00:00', endTime: '09:20:00',
    status: 'booked', description: null, createdBy: bopha,
  },
  {
    id: 2, doctor: drVisal, room: { id: 1, roomNumber: 'Room 101', branchId: 1 },
    appointmentDate: '2026-09-05', startTime: '09:20:00', endTime: '09:40:00',
    status: 'blocked', description: null, createdBy: bopha,
  },
  {
    id: 3, doctor: drDara, room: { id: 2, roomNumber: 'Room 102', branchId: 1 },
    appointmentDate: '2026-09-05', startTime: '10:00:00', endTime: '10:20:00',
    status: 'available', description: null, createdBy: bopha,
  },
];

export const MOCK_BOOKINGS: Booking[] = [
  {
    id: 'BK-000001',
    patient: { id: 5, username: 'mony', fullName: 'Mony Heng', tel: '012345678' },
    slot: {
      id: 1,
      doctor: { id: 3, fullName: 'Dr. Visal Sok' },
      department: { id: 1, name: 'General Medicine' },
      room: { id: 1, roomNumber: 'Room 101' },
      branch: branchRef,
      appointmentDate: '2026-09-05',
      startTime: '09:00:00',
      endTime: '09:20:00',
    },
    status: 'confirmed',
    complaintNotes: 'Fever and headache for 2 days',
    payment: { id: 1, paymentStatus: 'paid', amount: '15.00' },
    createdAt: CREATED,
    updatedAt: CREATED,
  },
];

export const MOCK_PAYMENTS: Payment[] = [
  {
    id: 1, bookingId: 'BK-000001', paymentMethod: 'qr', amount: '15.00', paymentStatus: 'paid',
    transactionRef: 'TRX-000001', description: 'Payment completed via QR', createdAt: CREATED,
  },
];

// Report figures derived from the slots/bookings above (same rules as report.service.ts).
export const MOCK_OCCUPANCY: OccupancyReport = { totalSlots: 3, occupiedSlots: 1, availableSlots: 1, occupancyRate: 33.33 };

export const MOCK_NO_SHOW: NoShowReport = { totalAppointments: 1, noShowAppointments: 0, noShowRate: 0 };

export const MOCK_TREND: TrendPoint[] = [{ period: '2026-09-05', appointments: 1 }];

export const MOCK_DOCTOR_REPORT: DoctorReportRow[] = [
  {
    doctor: { id: 3, fullName: 'Dr. Visal Sok' }, department: { id: 1, name: 'General Medicine' },
    totalSlots: 2, bookedSlots: 1, totalAppointments: 1, completedAppointments: 0, cancelledAppointments: 0, noShows: 0, occupancyRate: 50,
  },
  {
    doctor: { id: 4, fullName: 'Dr. Dara Meak' }, department: { id: 2, name: 'Dermatology' },
    totalSlots: 1, bookedSlots: 0, totalAppointments: 0, completedAppointments: 0, cancelledAppointments: 0, noShows: 0, occupancyRate: 0,
  },
];

export const MOCK_STATUS_SUMMARY: StatusSummaryReport = {
  totalAppointments: 1,
  byStatus: { pending_payment: 0, confirmed: 1, arrived: 0, completed: 0, no_show: 0, cancelled: 0 },
};

export const MOCK_DEPARTMENT_REPORT: DepartmentReportRow[] = [
  {
    department: { id: 1, name: 'General Medicine' },
    totalSlots: 2, bookedSlots: 1, totalAppointments: 1, completedAppointments: 0, cancelledAppointments: 0, noShows: 0, occupancyRate: 50,
  },
  {
    department: { id: 2, name: 'Dermatology' },
    totalSlots: 1, bookedSlots: 0, totalAppointments: 0, completedAppointments: 0, cancelledAppointments: 0, noShows: 0, occupancyRate: 0,
  },
];
