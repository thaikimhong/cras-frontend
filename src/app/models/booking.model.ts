import { NamedRef } from './api.model';
import { PaymentStatus } from './payment.model';

export type BookingStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'arrived'
  | 'completed'
  | 'no_show'
  | 'cancelled';

export interface Booking {
  id: string;
  patient: { id: number; username: string; fullName: string; tel: string | null };
  slot: {
    id: number;
    doctor: { id: number; fullName: string };
    department: NamedRef | null;
    room: { id: number; roomNumber: string };
    branch: NamedRef;
    appointmentDate: string;
    startTime: string;
    endTime: string;
  };
  status: BookingStatus;
  complaintNotes: string | null;
  payment: { id: number; paymentStatus: PaymentStatus; amount: string } | null;
  createdAt: string;
  updatedAt: string;
}
