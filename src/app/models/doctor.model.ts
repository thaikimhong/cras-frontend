import { NamedRef } from './api.model';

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
