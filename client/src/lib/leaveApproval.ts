/* Shared client-side leave approval display/authorization helpers. The server
 * remains the source of truth; these drive labels and mirror the strict
 * selected-approver policy so the UI never offers an unauthorized action. */
import type { Employee, LeaveRequest, Role } from '@/types';

export type LeaveApprovalAuthority = 'Manager' | 'HR' | 'Admin' | 'Self';

export interface LeaveUserLike {
  id: string;
  employeeId?: string | null;
  role?: Role;
}

export function isAdminRole(role: Role | undefined | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export function authorityForRole(role: Role | string | undefined | null): LeaveApprovalAuthority | null {
  if (role === 'MANAGER') return 'Manager';
  if (role === 'HR') return 'HR';
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return 'Admin';
  return null;
}

export function titleRole(role: string): string {
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'ADMIN') return 'Admin';
  if (role === 'HR') return 'HR';
  if (role === 'MANAGER') return 'Manager';
  if (role === 'EMPLOYEE') return 'Employee';
  return role;
}

export function approverHintForRole(role: Role | undefined | null): string {
  switch (role) {
    case 'HR':
      return 'Choose one authorized Manager or Admin user. Only that person will see and decide this request.';
    case 'MANAGER':
      return 'Choose one authorized HR or Admin user. You cannot approve your own leave.';
    case 'ADMIN':
      return 'Choose an authorized Super Admin. Admin leave cannot be self-approved.';
    case 'SUPER_ADMIN':
      return 'Choose an authorized Admin or another Super Admin. You cannot select yourself.';
    default:
      return 'Choose one authorized Manager or HR user. Only the person you select will see and decide this request.';
  }
}

/** Legacy compatibility + strict individual selected-approver matching. */
export function isAssignedApprover(
  request: LeaveRequest,
  user: LeaveUserLike | undefined | null,
  employees: Employee[] = [],
): boolean {
  if (!request || !user) return false;
  const myEmployeeId = user.employeeId ?? '';
  if (request.employeeId && myEmployeeId && request.employeeId === myEmployeeId) return false;
  if (request.approvalAuthority === 'Self' || request.selfApproved) return false;

  if (request.assignedApproverId) {
    return request.assignedApproverId === user.id;
  }

  // Only pre-migration rows have no assigned approver.
  if (request.approvalAuthority === 'Manager' && user.role === 'MANAGER') {
    const emp = employees.find((e) => e.id === request.employeeId);
    return Boolean(myEmployeeId && emp?.manager === myEmployeeId);
  }
  if (request.approvalAuthority === 'HR' && user.role === 'HR') return true;
  if (request.approvalAuthority === 'Admin' && isAdminRole(user.role)) return true;
  return false;
}

export function canDecideLeave(
  request: LeaveRequest,
  user: LeaveUserLike | undefined | null,
  employees: Employee[] = [],
): boolean {
  if (!request || !user) return false;
  if (request.status !== 'Pending') return false;
  if (request.approvalAuthority === 'Self' || request.selfApproved) return false;
  if (request.employeeId && user.employeeId && request.employeeId === user.employeeId) return false;
  return isAssignedApprover(request, user, employees);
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
      return 'Self-approved (legacy)';
    default:
      return request.approvalAuthority || '—';
  }
}

export function authorityBadgeStyle(authority: string): { background: string; color: string } {
  if (authority === 'HR') return { background: 'var(--blue-tint)', color: 'var(--blue)' };
  if (authority === 'Admin' || authority === 'Self') {
    return { background: 'var(--violet-tint, #ede9fe)', color: 'var(--violet, #6d28d9)' };
  }
  return { background: 'var(--teal-tint)', color: 'var(--teal)' };
}
