import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Department } from '../../models';

/** Body accepted by POST/PUT /departments — the API rejects any other field. */
export interface DepartmentPayload {
  name?: string;
  description?: string | null;
}

/** /departments endpoints (admin only). */
@Injectable({ providedIn: 'root' })
export class DepartmentService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/departments`;

  list(): Observable<Department[]> {
    return this.http.get<ApiResponse<Department[]>>(this.url).pipe(unwrap());
  }

  get(id: number): Observable<Department> {
    return this.http.get<ApiResponse<Department>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: DepartmentPayload): Observable<Department> {
    return this.http.post<ApiResponse<Department>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: DepartmentPayload): Observable<Department> {
    return this.http.put<ApiResponse<Department>>(`${this.url}/${id}`, body).pipe(unwrap());
  }
}

/** Display code derived from the id, e.g. 1 → `DEP-001` (the API has no code field). */
export function departmentCode(id: number): string {
  return `DEP-${String(id).padStart(3, '0')}`;
}
