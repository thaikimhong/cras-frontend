import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Room } from '../../models';

export interface RoomPayload {
  branchId?: number;
  roomNumber?: string;
  floor?: string | null;
  description?: string | null;
}

@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/rooms`;

  list(branchId?: number): Observable<Room[]> {
    const params = branchId !== undefined ? new HttpParams().set('branchId', branchId) : undefined;
    return this.http.get<ApiResponse<Room[]>>(this.url, { params }).pipe(unwrap());
  }

  get(id: number): Observable<Room> {
    return this.http.get<ApiResponse<Room>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: RoomPayload): Observable<Room> {
    return this.http.post<ApiResponse<Room>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: RoomPayload): Observable<Room> {
    return this.http.put<ApiResponse<Room>>(`${this.url}/${id}`, body).pipe(unwrap());
  }
}
