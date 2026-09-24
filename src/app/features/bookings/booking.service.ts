import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Booking, BookingStatus } from '../../models';

export interface BookingQuery {
  status?: BookingStatus;
  patientId?: number;
  doctorId?: number;
  departmentId?: number;
  appointmentDate?: string;
}

export type BookingAction = 'cancel' | 'check-in' | 'complete' | 'no-show';

export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending_payment: ['confirmed', 'cancelled'],
  confirmed: ['arrived', 'cancelled', 'no_show'],
  arrived: ['completed'],
  completed: [],
  no_show: [],
  cancelled: [],
};

const ACTION_TARGET: Record<BookingAction, BookingStatus> = {
  cancel: 'cancelled',
  'check-in': 'arrived',
  complete: 'completed',
  'no-show': 'no_show',
};

export function canTransition(status: BookingStatus, action: BookingAction): boolean {
  return BOOKING_TRANSITIONS[status].includes(ACTION_TARGET[action]);
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/bookings`;

  list(query: BookingQuery = {}): Observable<Booking[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http.get<ApiResponse<Booking[]>>(this.url, { params }).pipe(unwrap());
  }

  get(id: string): Observable<Booking> {
    return this.http.get<ApiResponse<Booking>>(`${this.url}/${encodeURIComponent(id)}`).pipe(unwrap());
  }

  create(body: {
    slotId: number;
    patientId?: number;
    complaintNotes?: string;
    guestName?: string;
    guestPhone?: string;
    guestEmail?: string;
  }): Observable<Booking> {
    return this.http.post<ApiResponse<Booking>>(this.url, body).pipe(unwrap());
  }

  act(id: string, action: BookingAction): Observable<Booking> {
    return this.http
      .put<ApiResponse<Booking>>(`${this.url}/${encodeURIComponent(id)}/${action}`, {})
      .pipe(unwrap());
  }
}
