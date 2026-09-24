import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, TimeSlot, TimeSlotStatus } from '../../models';

export interface TimeSlotQuery {
  doctorId?: number;
  roomId?: number;
  appointmentDate?: string;
  status?: TimeSlotStatus;
  fromDate?: string;
  toDate?: string;
}

export interface TimeSlotPayload {
  doctorId?: number;
  roomId?: number;
  appointmentDate?: string;
  startTime?: string;
  endTime?: string;
  description?: string | null;
}

@Injectable({ providedIn: 'root' })
export class TimeSlotService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/time-slots`;

  list(query: TimeSlotQuery = {}): Observable<TimeSlot[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http.get<ApiResponse<TimeSlot[]>>(this.url, { params }).pipe(unwrap());
  }

  get(id: number): Observable<TimeSlot> {
    return this.http.get<ApiResponse<TimeSlot>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: TimeSlotPayload): Observable<TimeSlot> {
    return this.http.post<ApiResponse<TimeSlot>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: TimeSlotPayload): Observable<TimeSlot> {
    return this.http.put<ApiResponse<TimeSlot>>(`${this.url}/${id}`, body).pipe(unwrap());
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<never>>(`${this.url}/${id}`).pipe(map(() => undefined));
  }
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function overlaps(a: { startTime: string; endTime: string }, b: { startTime: string; endTime: string }): boolean {
  return toMinutes(a.startTime) < toMinutes(b.endTime) && toMinutes(a.endTime) > toMinutes(b.startTime);
}
