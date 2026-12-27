import { NamedRef } from './api.model';

export interface Room {
  id: number;
  roomNumber: string;
  floor: string | null;
  description: string | null;
  branch: NamedRef;
}
