export type UserRole = 'investigator' | 'monitor' | 'ethics' | 'admin';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  password: string;
  avatar?: string;
  siteIds?: string[];
  projectIds?: string[];
  status: 'active' | 'disabled';
  createdAt: string;
  updatedAt: string;
}

export interface UserWithoutPassword extends Omit<User, 'password'> {}
