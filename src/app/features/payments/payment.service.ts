import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL, unwrap } from '../../core/api/api';
import { ApiResponse, Payment, PaymentMethod, PaymentStatus } from '../../models';

export interface PaymentQuery {
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  qr: 'QR Payment',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  paid: 'Paid',
  refunded: 'Refunded',
};

export const PAYMENT_NEXT_STATUS: Record<PaymentStatus, PaymentStatus | null> = {
  unpaid: 'paid',
  paid: 'refunded',
  refunded: null,
};

export interface CreatePaymentPayload {
  bookingId: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: 'unpaid' | 'paid';
  transactionRef?: string;
  description?: string;
}

export interface UpdatePaymentPayload {
  amount?: number;
  paymentMethod?: PaymentMethod | null;
  transactionRef?: string | null;
  description?: string | null;
}

/** /payments endpoints (admin/receptionist). */
@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/payments`;

  /** GET /payments — every payment, optionally filtered by status/method. */
  list(query: PaymentQuery = {}): Observable<Payment[]> {
    let params = new HttpParams();
    if (query.paymentStatus) params = params.set('paymentStatus', query.paymentStatus);
    if (query.paymentMethod) params = params.set('paymentMethod', query.paymentMethod);
    return this.http.get<ApiResponse<Payment[]>>(this.url, { params }).pipe(unwrap());
  }

  get(id: number): Observable<Payment> {
    return this.http.get<ApiResponse<Payment>>(`${this.url}/${id}`).pipe(unwrap());
  }

  create(body: CreatePaymentPayload): Observable<Payment> {
    return this.http.post<ApiResponse<Payment>>(this.url, body).pipe(unwrap());
  }

  update(id: number, body: UpdatePaymentPayload): Observable<Payment> {
    return this.http.put<ApiResponse<Payment>>(`${this.url}/${id}`, body).pipe(unwrap());
  }

  setStatus(id: number, paymentStatus: PaymentStatus): Observable<Payment> {
    return this.http.put<ApiResponse<Payment>>(`${this.url}/${id}/status`, { paymentStatus }).pipe(unwrap());
  }
}
