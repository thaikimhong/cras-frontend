import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Paginated, Role, RoleName, User } from '../../models';

export const ROLES: Role[] = [
  { id: 1, name: 'admin' },
  { id: 2, name: 'receptionist' },
  { id: 3, name: 'doctor' },
  { id: 4, name: 'patient' },
];

export const ROLE_LABELS: Record<RoleName, string> = {
  admin: 'Administrator',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  patient: 'Patient',
};

export const ROLE_ASSIGNMENT: Record<RoleName, { branch: 'required' | 'forbidden'; department: 'required' | 'forbidden' }> = {
  admin: { branch: 'forbidden', department: 'forbidden' },
  receptionist: { branch: 'required', department: 'forbidden' },
  doctor: { branch: 'required', department: 'required' },
  patient: { branch: 'forbidden', department: 'forbidden' },
};

export interface UserListQuery {
  page: number;
  limit: number;
  roleId?: number;
  isActive?: boolean;
}
export interface CreateUserPayload {
  username: string;
  password: string;
  fullName: string;
  roleId: number;
  email?: string;
  tel?: string;
  gender?: string;
  dateOfBirth?: string;
  specialization?: string;
  branchId?: number | null;
  departmentId?: number | null;
  description?: string;
}
export interface UpdateUserPayload {
  password?: string;
  fullName?: string;
  roleId?: number;
  email?: string | null;
  tel?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  specialization?: string | null;
  branchId?: number | null;
  departmentId?: number | null;
  description?: string | null;
}

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/users`;

  list(query: UserListQuery): Observable<Paginated<User>> {
    let params = new HttpParams().set('page', query.page).set('limit', query.limit);
    if (query.roleId !== undefined) params = params.set('roleId', query.roleId);
    if (query.isActive !== undefined) params = params.set('isActive', query.isActive);
    return this.http.get<ApiResponse<Paginated<User>>>(this.url, { params }).pipe(unwrap());
  }

  get(id: number): Observable<User> {
    return this.http.get<ApiResponse<User>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: CreateUserPayload): Observable<User> {
    return this.http.post<ApiResponse<User>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: UpdateUserPayload): Observable<User> {
    return this.http.put<ApiResponse<User>>(`${this.url}/${id}`, body).pipe(unwrap());
  }

  setStatus(id: number, isActive: boolean): Observable<User> {
    return this.http.put<ApiResponse<User>>(`${this.url}/${id}/status`, { isActive }).pipe(unwrap());
  }
}
