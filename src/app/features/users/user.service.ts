import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Paginated, Role, RoleName, User } from '../../models';

/**
 * The 4 fixed roles (seeded `roles` table). There is no /roles endpoint, so
 * the ids are mirrored here; they match GET /users responses.
 */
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

/**
 * Branch/department rules enforced by the API (assertRoleAssignment in
 * user.service.ts): which fields a role must / must not have.
 */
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

/** POST /users body (CreateUserDto). */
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

/** PUT /users/:id body (UpdateUserDto) — username can't be changed; password is optional (reset). */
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

/** /users endpoints (admin only). The list is paginated server-side. */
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
