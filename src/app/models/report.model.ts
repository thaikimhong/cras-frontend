import { NamedRef } from './api.model';

export interface ReportFilters {
  doctorId?: number;
  departmentId?: number;
  fromDate?: string;
  toDate?: string;
}

/** Rates are percentages rounded to 2 decimals (e.g. 50 means 50%). */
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
  completedAppointments: number;
  cancelledAppointments: number;
  noShows: number;
  occupancyRate: number;
}
