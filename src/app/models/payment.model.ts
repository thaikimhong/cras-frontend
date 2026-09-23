export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'qr';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

/** `SafePayment` from the API. `amount` is a decimal string, e.g. `"15.00"`. */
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
