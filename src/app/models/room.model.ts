import { NamedRef } from './api.model';

/** `SafeRoom` from the API. */
export interface Room {
  id: number;
  roomNumber: string;
  floor: string | null;
  description: string | null;
  branch: NamedRef;
}
