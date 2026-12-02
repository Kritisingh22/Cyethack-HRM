/* ============================================================
   Change Password — first-login / forced password change.

   Users with a temporary password must finish this form before
   the route guard allows access to HRM features.
   ============================================================ */
import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { changePassword as changePasswordApi } from '@/api/auth';
import logoMark from '../../../img/cyethack-logo.svg';

interface ChangePasswordPageProps {
  /** When set, the page auto-navigates here after a successful change. */
  redirectTo?: string;
}

type FieldErrors = {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
};

export function ChangePasswordPage({ redirectTo }: ChangePasswordPageProps) {
  const { user, login, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const passwordRules = [
    newPassword.length >= 12,
    /[A-Za-z]/.test(newPassword),
    /[0-9]/.test(newPassword),
    /[^A-Za-z0-9]/.test(newPassword),
  ];
  const strength = passwordRules.filter(Boolean).length;
  const strengthLabel = !newPassword ? 'Not set' : strength === 4 ? 'Strong' : strength >= 2 ? 'Fair' : 'Weak';

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (submitting.current) return;

    setError('');
    setFieldErrors({});
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }

    const errors: FieldErrors = {};
    if (!currentPassword) errors.currentPassword = 'Enter your current temporary password.';
    if (!newPassword) {
      errors.newPassword = 'Enter a new password.';
    } else if (newPassword.length < 12) {
      errors.newPassword = 'Use at least 12 characters.';
    } else if (!/[A-Za-z]/.test(newPassword)) {
      errors.newPassword = 'Include at least one letter.';
    } else if (!/[0-9]/.test(newPassword)) {
      errors.newPassword = 'Include at least one number.';
    } else if (!/[^A-Za-z0-9]/.test(newPassword)) {
      errors.newPassword = 'Include at least one special character.';
    }
    if (newPassword && newPassword === currentPassword) {
      errors.newPassword = 'Your new password must differ from the current password.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'The passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    submitting.current = true;
    setBusy(true);
    try {
      await changePasswordApi({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      try {
        await login(user.email, newPassword, false);
      } catch {
        await logout();
        toast('Your password was changed. Sign in with your new password to continue.', 'success');
        navigate('/login', { replace: true });
        return;
      }

      toast('Your password has been changed successfully.', 'success');
      navigate(redirectTo ?? '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed. Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="auth-brand">
          <img src={logoMark} alt="" />
          <span className="nm">CYETHACK</span>
          <span className="sl">HRM Portal</span>
        </div>
        <div className="auth-title">Change Your Temporary Password</div>
        <div className="auth-sub">
          Your account is using a temporary password. Please create a new password to continue.
        </div>

        {error ? <div className="auth-error" role="alert">{error}</div> : null}

        <div className="auth-field">
          <label htmlFor="cpwCurrent">Current Temporary Password</label>
          <div className="auth-inwrap">
            <input
              id="cpwCurrent"
              type={showCurrent ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              className={fieldErrors.currentPassword ? 'invalid' : ''}
              aria-invalid={Boolean(fieldErrors.currentPassword)}
              aria-describedby={fieldErrors.currentPassword ? 'cpwCurrentError' : undefined}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
              }}
              placeholder="Enter your current password"
              disabled={busy}
            />
            <button
              className="auth-toggle"
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
            >
              {showCurrent ? 'Hide' : 'Show'}
            </button>
          </div>
          {fieldErrors.currentPassword ? <div id="cpwCurrentError" className="auth-error" role="alert">{fieldErrors.currentPassword}</div> : null}
        </div>

        <div className="auth-field">
          <label htmlFor="cpwNew">New Password</label>
          <div className="auth-inwrap">
            <input
              id="cpwNew"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              className={fieldErrors.newPassword ? 'invalid' : ''}
              aria-invalid={Boolean(fieldErrors.newPassword)}
              aria-describedby={fieldErrors.newPassword ? 'cpwNewError' : 'cpwStrength'}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setFieldErrors((prev) => ({ ...prev, newPassword: undefined, confirmPassword: undefined }));
              }}
              placeholder="Create a new password"
              disabled={busy}
            />
            <button
              className="auth-toggle"
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
            >
              {showNew ? 'Hide' : 'Show'}
            </button>
          </div>
          <div id="cpwStrength" role="meter" aria-valuemin={0} aria-valuemax={4} aria-valuenow={strength} aria-label={`Password strength: ${strengthLabel}`}>
            <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
              {passwordRules.map((met, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  style={{
                    height: 4,
                    flex: 1,
                    borderRadius: 4,
                    background: met ? 'var(--teal-strong)' : 'var(--border)',
                  }}
                />
              ))}
            </div>
            <small style={{ display: 'block', marginTop: 5, color: 'var(--text-2)' }}>
              Password strength: {strengthLabel}. Use at least 12 characters with a letter, number, and special character.
            </small>
          </div>
          {fieldErrors.newPassword ? <div id="cpwNewError" className="auth-error" role="alert">{fieldErrors.newPassword}</div> : null}
        </div>

        <div className="auth-field">
          <label htmlFor="cpwConfirm">Confirm New Password</label>
          <div className="auth-inwrap">
            <input
              id="cpwConfirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              className={fieldErrors.confirmPassword ? 'invalid' : ''}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={fieldErrors.confirmPassword ? 'cpwConfirmError' : undefined}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }}
              placeholder="Re-enter your new password"
              disabled={busy}
            />
            <button
              className="auth-toggle"
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
            >
              {showConfirm ? 'Hide' : 'Show'}
            </button>
          </div>
          {fieldErrors.confirmPassword ? <div id="cpwConfirmError" className="auth-error" role="alert">{fieldErrors.confirmPassword}</div> : null}
        </div>

        <button className="btn btn-primary auth-btn" type="submit" disabled={busy}>
          {busy ? 'Changing password…' : 'Change Password'}
          {!busy ? <Icon name="chevronRight" size={16} /> : null}
        </button>
      </form>
    </div>
  );
}
