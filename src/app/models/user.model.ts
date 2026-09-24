import { NamedRef } from './api.model';

export type RoleName = 'admin' | 'receptionist' | 'doctor' | 'patient';

export interface Role {
  id: number;
  name: RoleName;
}

export interface User {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  tel: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  specialization: string | null;
  isActive: boolean;
  role: Role;
  branch: NamedRef | null;
  department: NamedRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  branchId: number | null;
  departmentId: number | null;
}

export interface LoginResult {
  accessToken: string;
  user: AuthUser;
}
