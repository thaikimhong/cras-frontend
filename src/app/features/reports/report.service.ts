import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import {
  ApiResponse,
  DepartmentReportRow,
  DoctorReportRow,
  NoShowReport,
  OccupancyReport,
  ReportFilters,
  StatusSummaryReport,
  TrendGroupBy,
  TrendPoint,
} from '../../models';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/reports`;

  occupancy(filters: ReportFilters): Observable<OccupancyReport> {
    return this.get<OccupancyReport>('/occupancy', filters);
  }

  noShow(filters: ReportFilters): Observable<NoShowReport> {
    return this.get<NoShowReport>('/no-show', filters);
  }

  trend(filters: ReportFilters, groupBy: TrendGroupBy): Observable<TrendPoint[]> {
    return this.get<TrendPoint[]>('/appointments/trend', { ...filters, groupBy });
  }

  /** Bookings grouped by status, for the same filters as the other reports. */
  statusSummary(filters: ReportFilters): Observable<StatusSummaryReport> {
    return this.get<StatusSummaryReport>('/appointments/status-summary', filters);
  }

  doctors(filters: ReportFilters): Observable<DoctorReportRow[]> {
    const { doctorId: _ignored, ...rest } = filters;
    return this.get<DoctorReportRow[]>('/doctors', rest);
  }

  /** The API ignores `doctorId` here — only `departmentId`/`fromDate`/`toDate` apply. */
  departments(filters: ReportFilters): Observable<DepartmentReportRow[]> {
    const { doctorId: _ignored, ...rest } = filters;
    return this.get<DepartmentReportRow[]>('/departments', rest);
  }

  private get<T>(path: string, query: object): Observable<T> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return this.http.get<ApiResponse<T>>(`${this.url}${path}`, { params }).pipe(unwrap());
  }
}
