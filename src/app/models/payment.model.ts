export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'qr';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export interface Payment {
  id: number;
  bookingId: string;
  paymentMethod: PaymentMethod | null;
  amount: string;
  paymentStatus: PaymentStatus;
  transactionRef: string | null;
  description: string | null;
  createdAt: string;
}
