import { UserRole } from '../services/auth.service';
import { IncidentCategory } from './incident.model';

export interface UserSummaryDto {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAtUtc: string;
  // Categories an Engineer handles; email incidents are auto-assigned by them
  specialties: IncidentCategory[];
}

// Shared with all staff by GET /api/users/directory (no email)
export interface UserDirectoryEntry {
  id: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}
