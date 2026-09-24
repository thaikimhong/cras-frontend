import { NamedRef } from './api.model';

export interface ReportFilters {
  doctorId?: number;
  departmentId?: number;
  fromDate?: string;
  toDate?: string;
}

export interface OccupancyReport {
  totalSlots: number;
  occupiedSlots: number;
  availableSlots: number;
  occupancyRate: number;
}

export interface NoShowReport {
  totalAppointments: number;
  noShowAppointments: number;
  noShowRate: number;
}

export type TrendGroupBy = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface TrendPoint {
  period: string;
  appointments: number;
}

export interface DoctorReportRow {
  doctor: { id: number; fullName: string };
  department: NamedRef | null;
  totalSlots: number;
  bookedSlots: number;
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  noShows: number;
  occupancyRate: number;
}

export type BookingStatusCount = Record<
  'pending_payment' | 'confirmed' | 'arrived' | 'completed' | 'no_show' | 'cancelled',
  number
>;

export interface StatusSummaryReport {
  totalAppointments: number;
  byStatus: BookingStatusCount;
}

/** GET /reports/departments ignores `doctorId`; only `departmentId`/`fromDate`/`toDate` apply. */
export interface DepartmentReportRow {
  department: NamedRef;
  totalSlots: number;
  bookedSlots: number;
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  noShows: number;
  occupancyRate: number;
}
