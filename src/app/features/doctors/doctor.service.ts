import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Doctor } from '../../models';

/** POST /doctors body (CreateDoctorDto). The role is always "doctor" server-side. */
export interface CreateDoctorPayload {
  username: string;
  password: string;
  fullName: string;
  branchId: number;
  departmentId: number;
  email?: string;
  tel?: string;
  gender?: string;
  dateOfBirth?: string;
  specialization?: string;
  description?: string;
}

/** PUT /doctors/:id body (UpdateDoctorDto) — no username/password; branch & department can't be cleared. */
export interface UpdateDoctorPayload {
  fullName?: string;
  branchId?: number;
  departmentId?: number;
  email?: string | null;
  tel?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  specialization?: string | null;
  description?: string | null;
}

/** /doctors endpoints (admin only). */
@Injectable({ providedIn: 'root' })
export class DoctorService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/doctors`;

  list(): Observable<Doctor[]> {
    return this.http.get<ApiResponse<Doctor[]>>(this.url).pipe(unwrap());
  }

  get(id: number): Observable<Doctor> {
    return this.http.get<ApiResponse<Doctor>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: CreateDoctorPayload): Observable<Doctor> {
    return this.http.post<ApiResponse<Doctor>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: UpdateDoctorPayload): Observable<Doctor> {
    return this.http.put<ApiResponse<Doctor>>(`${this.url}/${id}`, body).pipe(unwrap());
  }

  setStatus(id: number, isActive: boolean): Observable<Doctor> {
    return this.http.put<ApiResponse<Doctor>>(`${this.url}/${id}/status`, { isActive }).pipe(unwrap());
  }
}
