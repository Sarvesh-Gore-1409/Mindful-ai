import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { type z } from 'zod';
import { accountError, useResetPassword } from '@/features/auth/account-api';
import { resetPasswordSchema } from '@/features/auth/account-validation';
import { AnimatedWelcome } from '@/features/auth/components/AnimatedWelcome';
import { PasswordField } from '@/features/auth/components/PasswordField';
import { ApiError } from '@/services/api/api-error';

export function ResetPasswordPage() {
  const { hash } = useLocation();
  return (
    <ResetPasswordForm
      key={hash}
      linkToken={new URLSearchParams(hash.slice(1)).get('token') ?? ''}
    />
  );
}

function ResetPasswordForm({ linkToken }: { linkToken: string }) {
  const [updated, setUpdated] = useState(false);
  const [invalidLink, setInvalidLink] = useState(() => !/^[A-Za-z0-9_-]{43}$/.test(linkToken));
  const change = useResetPassword();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  useEffect(() => {
    const { hash, pathname, search } = window.location;
    if (new URLSearchParams(hash.slice(1)).has('token')) {
      window.history.replaceState(window.history.state, '', pathname + search);
    }
  }, []);

  const submit = handleSubmit(async ({ password }) => {
    try {
      await change.mutateAsync({ token: linkToken, password });
      reset();
      change.reset();
      setUpdated(true);
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === 'RESET_LINK_INVALID') {
        reset();
        change.reset();
        setInvalidLink(true);
      }
    }
  });

  return (
    <div className="auth-split">
      <section className="auth-card auth-form-pane">
        <p className="auth-tag">
          <KeyRound size={16} aria-hidden="true" /> Account recovery
        </p>
        <h1>
          Reset your <em>password.</em>
        </h1>
        {updated ? (
          <div className="stack" role="status">
            <h2>Password updated</h2>
            <p>You can now sign in with your new password. Your previous sessions have ended.</p>
            <Link to="/login" className="landing-btn self-start">
              Sign in
            </Link>
          </div>
        ) : invalidLink ? (
          <div className="stack" role="alert">
            <p>This reset link is invalid, expired, or already used.</p>
            <Link to="/forgot-password" className="landing-btn self-start">
              Request a new link
            </Link>
          </div>
        ) : (
          <form className="auth-form" noValidate onSubmit={submit}>
            <p>Choose a new password with at least 12 characters.</p>
            <PasswordField
              label="New password"
              field={{
                ...register('password'),
                autoComplete: 'new-password',
                'aria-invalid': Boolean(errors.password),
                'aria-describedby': errors.password ? 'reset-password-error' : undefined,
              }}
            />
            {errors.password && (
              <p className="auth-error" id="reset-password-error" role="alert">
                {errors.password.message}
              </p>
            )}
            <PasswordField
              label="Confirm new password"
              field={{
                ...register('confirm'),
                autoComplete: 'new-password',
                'aria-invalid': Boolean(errors.confirm),
                'aria-describedby': errors.confirm ? 'reset-confirm-error' : undefined,
              }}
            />
            {errors.confirm && (
              <p className="auth-error" id="reset-confirm-error" role="alert">
                {errors.confirm.message}
              </p>
            )}
            {change.isError && (
              <p className="auth-error" role="alert">
                {accountError(change.error)}
              </p>
            )}
            <button className="landing-btn auth-full-btn" disabled={change.isPending} type="submit">
              {change.isPending ? 'Updating password…' : 'Reset password'}
            </button>
          </form>
        )}
        {!updated && (
          <Link to="/login" className="auth-back">
            <ArrowLeft size={16} aria-hidden="true" /> Back to Login
          </Link>
        )}
      </section>
      <AnimatedWelcome
        title={
          <>
            A fresh start. <em>One step at a time.</em>
          </>
        }
        description="Choose a new password to return to your MindfulStep workspace."
      />
    </div>
  );
}
