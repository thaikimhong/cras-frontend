export type TimeSlotStatus = 'available' | 'booked' | 'completed' | 'blocked' | 'cancelled';

export interface UserRef {
  id: number;
  username: string;
  fullName: string;
}

/** `SafeTimeSlot` from the API. Dates are `YYYY-MM-DD`, times `HH:mm:ss`. */
export interface TimeSlot {
  id: number;
  doctor: UserRef;
  room: { id: number; roomNumber: string; branchId: number };
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: TimeSlotStatus;
  description: string | null;
  createdBy: UserRef;
}
