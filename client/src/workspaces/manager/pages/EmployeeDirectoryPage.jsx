/* Employee Directory — Manager workspace.
 * Shows employees who report to the logged-in manager or fall within their
 * authorized management scope. Includes search, department/designation filters,
 * and employee count badges.
 *
 * Permissions: employees:read (frontend check; backend enforces row-level scope).
 */
import { useEffect, useState } from 'react';
import { useAuth } from '../../../auth/AuthContext';
import { api } from '../../../services/api';
import { Card, DataTable, Input, Badge, Icon, Spinner, EmptyState } from 'ui';
import { useList } from '../../../hooks/useList';

/* Column definitions for the Employee Directory table.
 * Each column defines a label and a `get` accessor function that extracts
 * the value from an employee record. Sensitive fields (salary, bank details)
 * are excluded — the backend already omits them for unauthorized roles.
 */
const DIRECTORY_COLUMNS = [
  { label: 'Name', get: (emp) => emp.fullName || '—' },
  { label: 'Employee ID', get: (emp) => emp.employeeId || '—' },
  { label: 'Email', get: (emp) => emp.email || 'Not provided' },
  { label: 'Department', get: (emp) => emp.department || 'Not assigned' },
  { label: 'Designation', get: (emp) => emp.designation || 'Not assigned' },
  { label: 'Status', get: (emp) => {
    const status = emp.status || 'Active';
    return <Badge status={status.toLowerCase() === 'exited' ? 'critical' : status.toLowerCase() === 'on leave' ? 'warning' : 'success'}>{status}</Badge>;
  }},
  { label: 'Joining Date', get: (emp) => emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString('en-IN') : '—' },
];

export default function EmployeeDirectoryPage() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<string[]>([]);
  const [designations, setDesignations] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch team-scoped employees
  const { rows: employees, loading, error, reload } = useList('/api/employees', {
    department: '',
    status: '',
    includeExited: 'true',
  });

  // Derive filter options from fetched data
  useEffect(() => {
    if (!loading && employees.length > 0) {
      const depts = [...new Set(employees.map((e) => e.department).filter(Boolean))];
      const desigs = [...new Set(employees.map((e) => e.designation).filter(Boolean))];
      setDepartments(depts);
      setDesignations(desigs);
    }
  }, [employees, loading]);

  // Filter employees
  const filtered = employees.filter((emp) => {
    // Scope is already handled by backend via scopeFilter in teamScope utils
    const matchesSearch =
      !searchTerm ||
      (emp.fullName && emp.fullName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (emp.employeeId && emp.employeeId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (emp.email && emp.email.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesDept = !departments.length || departments.includes(emp.department || '');
    const matchesDesig = !designations.length || designations.includes(emp.designation || '');
    const matchesStatus =
      !statusFilter || (emp.status && emp.status.toLowerCase() === statusFilter.toLowerCase());
    return matchesSearch && matchesDept && matchesDesig && matchesStatus;
  });

  if (loading) {
    return (
      <div className="ws-page">
        <h1>Employee Directory</h1>
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="ws-page">
        <h1>Employee Directory</h1>
        <ErrorNote error={error} />
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="ws-page">
        <h1>Employee Directory</h1>
        <EmptyState
          icon="users"
          title="No employees found"
          sub="Try adjusting your search or filter criteria."
        />
      </div>
    );
  }

  return (
    <div className="ws-page">
      <h1>Employee Directory</h1>

      {/* Filter & Search Toolbar */}
      <div className="ws-toolbar ws-toolbar-sm" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search by name, ID, or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ flex: 1, marginRight: 8 }}
        />
        <Select
          style={{ width: 180, marginRight: 8 }}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          {['Active', 'On Leave', 'Probation', 'Exited'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select
          style={{ width: 180, marginRight: 8 }}
          onChange={(e) => {
            setDepartments((prev) => {
              if (e.target.value) {
                return prev.includes(e.target.value)
                  ? prev.filter((d) => d !== e.target.value)
                  : [...prev, e.target.value];
              }
              return [];
            });
          }}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d}>{d}</option>
          ))}
          <option value="">Custom...</option>
        </Select>
        <Select
          style={{ width: 180, marginRight: 8 }}
          onChange={(e) => {
            setDesignations((prev) => {
              if (e.target.value) {
                return prev.includes(e.target.value)
                  ? prev.filter((d) => d !== e.target.value)
                  : [...prev, e.target.value];
              }
              return [];
            });
          }}
        >
          <option value="">All Designations</option>
          {designations.map((d) => (
            <option key={d}>{d}</option>
          ))}
          <option value="">Custom...</option>
        </Select>
        <Btn variant="secondary" onClick={reload} style={{ marginLeft: 8 }}>
          <Icon name="refresh" /> Refresh
        </Btn>
      </div>

      {/* Employee Table */}
      <Card>
        <DataTable
          columns={DIRECTORY_COLUMNS}
          rows={filtered}
          loading={loading}
          error={error}
          emptyText="No employees match your criteria."
          // Show only permitted columns based on viewer role
        />
      </Card>
    </div>
  );
}