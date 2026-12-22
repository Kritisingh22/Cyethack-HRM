/* Shared client-side leave approval policy/display helpers. The server remains
 * the source of truth for every rule; these only drive the form/UI and labels. */
import type { LeaveRequest, Role } from '@/types';

export type LeaveApprovalAuthority = 'Manager' | 'HR' | 'Admin' | 'Self';

export interface ApproverOption {
  value: LeaveApprovalAuthority;
  label: string;
  hint: string;
}

export function isAdminRole(role: Role | undefined | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export function approverOptionsForRole(role: Role | undefined | null): ApproverOption[] {
  switch (role) {
    case 'SUPER_ADMIN':
    case 'ADMIN':
      return [];
    case 'MANAGER':
      return [
        {
          value: 'Self',
          label: 'Self (auto-approved)',
          hint: 'Your leave will be saved as Approved immediately with a self-approved note.',
        },
        {
          value: 'HR',
          label: 'HR',
          hint: 'Sent only to the HR team for approval.',
        },
        {
          value: 'Admin',
          label: 'Admin',
          hint: 'Sent only to the Admin team for approval.',
        },
      ];
    case 'HR':
      return [
        {
          value: 'Manager',
          label: 'Manager (my reporting manager)',
          hint: 'Sent only to your reporting manager for approval.',
        },
        {
          value: 'Admin',
          label: 'Admin',
          hint: 'Sent only to the Admin team for approval.',
        },
      ];
    default:
      return [
        {
          value: 'Manager',
          label: 'Manager (my reporting manager)',
          hint: 'Sent only to your reporting manager for approval.',
        },
        {
          value: 'HR',
          label: 'HR',
          hint: 'Sent only to the HR team for approval.',
        },
      ];
  }
}

export function defaultAuthorityForRole(role: Role | undefined | null): LeaveApprovalAuthority {
  if (isAdminRole(role)) return 'Self';
  if (role === 'MANAGER') return 'HR';
  return 'Manager';
}

export function sentToLabel(request: LeaveRequest): string {
  if (request.assignedApproverName) {
    const role = request.assignedApproverRole ? ` (${titleRole(request.assignedApproverRole)})` : '';
    return `${request.assignedApproverName}${role}`;
  }
  switch (request.approvalAuthority) {
    case 'Manager':
      return 'Reporting manager';
    case 'HR':
      return 'HR team';
    case 'Admin':
      return 'Admin team';
    case 'Self':
      return 'Self (auto-approved)';
    default:
      return request.approvalAuthority || '—';
  }
}

export function titleRole(role: string): string {
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'ADMIN') return 'Admin';
  if (role === 'HR') return 'HR';
  if (role === 'MANAGER') return 'Manager';
  if (role === 'EMPLOYEE') return 'Employee';
  return role;
}

export function authorityBadgeStyle(authority: string): { background: string; color: string } {
  if (authority === 'HR') return { background: 'var(--blue-tint)', color: 'var(--blue)' };
  if (authority === 'Admin' || authority === 'Self') {
    return { background: 'var(--violet-tint, #ede9fe)', color: 'var(--violet, #6d28d9)' };
  }
  return { background: 'var(--teal-tint)', color: 'var(--teal)' };
}
