import { NamedRef } from './api.model';
import { PaymentStatus } from './payment.model';
import { UserRef } from './time-slot.model';

export type BookingStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'arrived'
  | 'completed'
  | 'no_show'
  | 'cancelled';

/** `SafeBooking` from the API. Booking ids are strings like `BK-000001`. */
export interface Booking {
  id: string;
  patient: UserRef;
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
