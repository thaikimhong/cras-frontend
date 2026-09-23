import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Branch, Doctor, Room } from '../../models';

/** Body accepted by POST/PUT /branches — the API rejects any other field. */
export interface BranchPayload {
  name?: string;
  logo?: string | null;
  phone?: string | null;
  address?: string | null;
  description?: string | null;
}

/** /branches endpoints (admin only). */
@Injectable({ providedIn: 'root' })
export class BranchService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/branches`;

  list(): Observable<Branch[]> {
    return this.http.get<ApiResponse<Branch[]>>(this.url).pipe(unwrap());
  }

  get(id: number): Observable<Branch> {
    return this.http.get<ApiResponse<Branch>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: BranchPayload): Observable<Branch> {
    return this.http.post<ApiResponse<Branch>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: BranchPayload): Observable<Branch> {
    return this.http.put<ApiResponse<Branch>>(`${this.url}/${id}`, body).pipe(unwrap());
  }

  /** GET /rooms and GET /doctors — used for per-branch counts. */
  rooms(): Observable<Room[]> {
    return this.http.get<ApiResponse<Room[]>>(`${API_URL}/rooms`).pipe(unwrap());
  }

  doctors(): Observable<Doctor[]> {
    return this.http.get<ApiResponse<Doctor[]>>(`${API_URL}/doctors`).pipe(unwrap());
  }
}

/** Display code derived from the id, e.g. 1 → `BR-001` (the API has no branch code field). */
export function branchCode(id: number): string {
  return `BR-${String(id).padStart(3, '0')}`;
}
