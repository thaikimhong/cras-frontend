import { NamedRef } from './api.model';

/** `SafeDoctor` from the API — a user with role=doctor; branch and department are always set. */
export interface Doctor {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  tel: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  specialization: string | null;
  isActive: boolean;
  branch: NamedRef;
  department: NamedRef;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}
