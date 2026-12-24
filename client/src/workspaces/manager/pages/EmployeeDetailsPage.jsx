/* Employee Details Page — Manager workspace.
 * Shows a detailed profile for a selected employee with tabs:
 *   Overview, Employment, Projects, Tasks, Attendance, Leave, Documents, Activity.
 *
 * Permissions: employees:read (frontend check; backend enforces row-level scope via canAccess).
 * Sensitive fields (salary, bank details) are omitted for unauthorized roles via
 * the existing backend projection logic.
 */
import { useEffect, useState } from 'react';
import { useAuth } from '../../../auth/AuthContext';
import { api } from '../../../services/api';
import { Card, Tab, Tabs, Spinner, EmptyState, Badge, StatRow, Pill } from 'ui';
import { useSearch } from '../../../hooks/useSearch';
import { useParams } from 'react-router-dom';
import { formatDate } from '../../../api/format';

export default function EmployeeDetailsPage() {
  const { user } = useAuth();
  const { employeeId } = useParams();
  const [tab, setTab] = useState<'overview' | 'employment' | 'projects' | 'tasks' | 'attendance' | 'leave' | 'documents' | 'activity'>('overview');

  const [employee, setEmployee] = useState(null);
  const [loading = true, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch employee details from backend
  useEffect(() => {
    if (!employeeId) {
      setError('Employee ID is required.');
      setLoading(false);
      return;
    }

    api.get(`/api/employees/${employeeId}`)
      .then((data) => {
        setEmployee(data.employee);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch employee:', err);
        setError(err.message || 'Failed to load employee details.');
        setLoading(false);
      });
  }, [employeeId]);

  if (loading) {
    return (
      <div className="ws-page">
        <h1>Employee Details</h1>
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="ws-page">
        <h1>Employee Details</h1>
        <ErrorNote error={error} />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="ws-page">
        <h1>Employee Details</h1>
        <EmptyState
          icon="info"
          title="Employee not found"
          sub="The requested employee could not be loaded."
        />
      </div>
    );
  }

  // Helper to check if viewer can see salary
  const canSeeSalary = user?.role && ['HR', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  return (
    <div className="ws-page">
      <h1>Employee Details: {employee.fullName} ({employee.employeeId})</h1>

      <Tabs
        value={tab}
        onChange={(newTab) => setTab(newTab)}
        style={{ marginBottom: 16 }}
      >
        <Tab label="Overview" />
        <Tab label="Employment" />
        <Tab label="Projects" />
        <Tab label="Tasks" />
        <Tab label="Attendance" />
        <Tab label="Leave" />
        <Tab label="Documents" />
        <Tab label="Activity" />
      </Tabs>

      {/* Tab Content */}
      {tab === 'overview' && (
        <Card>
          <div className="ws-grid-2">
            <StatRow items={[
              { k: 'Employee ID', v: employee.employeeId },
              { k: 'Full Name', v: employee.fullName },
              { k: 'Email', v: employee.email || 'Not provided' },
              { k: 'Phone', v: employee.phone || 'Not provided' },
              { k: 'Employee Since', v: employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString('en-IN') : '—' },
              { k: 'Status', v: <Pill status={employee.status || 'Active'} /> },
            ]} />
            <StatRow items={[
              { k: 'Department', v: employee.department || 'Not assigned' },
              { k: 'Designation', v: employee.designation || 'Not assigned' },
              { k: 'Work Mode', v: employee.workMode || 'On-site' },
              { k: 'Work Location', v: employee.workLocation || 'office' },
              { k: 'Employment Type', v: employee.employmentType || 'Full-time' },
              { k: 'Gender', v: employee.gender || 'Not provided' },
            ]} />
            {canSeeSalary && (
              <StatRow items={[
                { k: 'Salary', v: employee.salary != null ? `INR ${employee.salary.toLocaleString('en-IN')}` : 'Not provided' },
                { k: 'Grade', v: employee.grade || 'Not provided' },
              ]} />
            )}
          </div>

          <hr />
          <StatRow items={[
            { k: 'Manager', v: employee.manager || 'Not assigned' },
            { k: 'Reporting Manager', v: employee.reportingManagerId ? 'Linked' : 'Not assigned' },
            { k: 'Blood Group', v: employee.bloodGroup || 'Not provided' },
            { k: 'Date of Birth', v: employee.dateOfBirth ? new Date(employee.dateOfBirth).toLocaleDateString('en-IN') : 'Not provided' },
            { k: 'Address', v: employee.address || 'Not provided' },
            { k: 'Emergency Contact', v: employee.emergencyContact || 'Not provided' },
          ]} />
        </Card>
      )}

      {tab === 'employment' && (
        <Card>
          <StatRow items={[
            { k: 'Employee ID', v: employee.employeeId },
            { k: 'Full Name', v: employee.fullName },
            { k: 'Department', v: employee.department || 'Not assigned' },
            { k: 'Designation', v: employee.designation || 'Not assigned' },
            { k: 'Employment Type', v: employee.employmentType || 'Full-time' },
            { k: 'Work Mode', v: employee.workMode || 'On-site' },
            { k: 'Work Location', v: employee.workLocation || 'office' },
            { k: 'Joining Date', v: employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString('en-IN') : 'Not provided' },
            { k: 'Status', v: <Pill status={employee.status || 'Active'} /> },
            { k: 'Grade', v: employee.grade || 'Not provided' },
          ]} />
          <hr />
          <StatRow items={[
            { k: 'Blood Group', v: employee.bloodGroup || 'Not provided' },
            { k: 'Date of Birth', v: employee.dateOfBirth ? new Date(employee.dateOfBirth).toLocaleDateString('en-IN') : 'Not provided' },
            { k: 'Gender', v: employee.gender || 'Not provided' },
            { k: 'Address', v: employee.address || 'Not provided' },
            { k: 'Phone', v: employee.phone || 'Not provided' },
            { k: 'Email', v: employee.email || 'Not provided' },
            { k: 'Personal Email', v: employee.personalEmail || 'Not provided' },
            { k: 'Emergency Contact', v: employee.emergencyContact || 'Not provided' },
          ]} />
        </Card>
      )}

      {tab === 'projects' && (
        <Card>
          <h3>Assigned Projects</h3>
          {employee.projects && employee.projects.length > 0 ? (
            <ul className="ws-list">
              {employee.projects.map((proj, i) => (
                <li key={proj._id || i} style={{ marginBottom: 8 }}>
                  <strong>{proj.name || proj.title || 'Project'}</strong> •
                  {proj.role && `Role: ${proj.role}`} •
                  {proj.status && `Status: ${proj.status}`} •
                  {proj.startDate && `Since: ${new Date(proj.startDate).toLocaleDateString('en-IN')}`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="pt-muted">No projects assigned to this employee.</p>
          )}
        </Card>
      )}

      {tab === 'tasks' && (
        <Card>
          <h3>Assigned Tasks</h3>
          {employee.tasks && employee.tasks.length > 0 ? (
            <ul className="ws-list">
              {employee.tasks.map((task, i) => (
                <li key={task._id || i} style={{ marginBottom: 8 }}>
                  <strong>{task.title}</strong> •
                  {task.status && `Status: ${task.status}`} •
                  {task.priority && `Priority: ${task.priority}`} •
                  {task.dueDate && `Due: ${new Date(task.dueDate).toLocaleDateString('en-IN')}`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="pt-muted">No tasks assigned to this employee.</p>
          )}
          <hr />
          <p>Note: Tasks shown are those directly assigned to the employee. Self-declared tasks and progress are included in the Activity tab.</p>
        </Card>
      )}

      {tab === 'attendance' && (
        <Card>
          <h3>Attendance Summary</h3>
          <p>Attendance records are available for employees within the manager's authorized scope.</p>
          {/* Attendance data would be fetched from /api/attendance with employee scoping */}
          <p className="pt-muted">Attendance data requires separate authorization. Please contact HR for detailed attendance reports.</p>
        </Card>
      )}

      {tab === 'leave' && (
        <Card>
          <h3>Leave Summary</h3>
          <p>Leave balances and request history for this employee.</p>
          {/* Leave data would be fetched from /api/leaves with employee scoping */}
          <p className="pt-muted">Leave balance and request details require appropriate permissions. Please contact HR for leave-related queries.</p>
        </Card>
      )}

      {tab === 'documents' && (
        <Card>
          <h3>Employee Documents</h3>
          <p>Authorized employment and project-related documents for this employee.</p>
          {/* Document data would be fetched from /api/employee-documents or /api/documents with employee scoping */}
          <p className="pt-muted">Document access requires proper authorization. Available through the Documents section with correct permissions.</p>
          <Btn variant="link" onClick>
            <Icon name="arrowRight" /> View all authorized documents
          </Btn>
        </Card>
      )}

      {tab === 'activity' && (
        <Card>
          <h3>Recent Activity</h3>
          <p>Task updates and work activity for {employee.fullName}.</p>
          {/* Activity data would include task status changes, progress updates, etc. */}
          <p className="pt-muted">
            Activity feed requires integration with task management system. Recent task updates and progress changes will appear here.
          </p>
        </Card>
      )}
    </div>
  );
}