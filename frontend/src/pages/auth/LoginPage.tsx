import { ArrowRight, Compass, LogIn } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AnimatedWelcome } from '@/features/auth/components/AnimatedWelcome';
import { PasswordField } from '@/features/auth/components/PasswordField';
import { OpenDemo } from '@/features/auth/components/OpenDemo';
import {
  accountError,
  accountLanding,
  useAccountAccess,
  useSignIn,
} from '@/features/auth/account-api';
import { loginSchema } from '@/features/auth/account-validation';
import { resetDashboardPreview, useDemoAccess } from '@/features/auth/dashboard-access';

export function LoginPage() {
  const { availability, account } = useAccountAccess();
  const navigate = useNavigate();
  const signIn = useSignIn();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  if (account.data) return <Navigate to={accountLanding(account.data)} replace />;

  return (
    <div className="auth-split">
      <section className="auth-card auth-form-pane">
        <p className="auth-tag">
          <LogIn size={15} aria-hidden="true" />{' '}
          {availability.data ? 'Your MindfulStep account' : 'Account preview'}
        </p>
        <h1>
          Welcome <em>Back.</em>
        </h1>
        <p>Sign in to continue your MindfulStep journey.</p>
        {availability.isPending ? (
          <p role="status">Checking account availability…</p>
        ) : availability.data ? (
          <form
            className="auth-form"
            noValidate
            onSubmit={handleSubmit(async (values) => {
              try {
                const signedIn = await signIn.mutateAsync(values);
                reset();
                signIn.reset();
                resetDashboardPreview();
                useDemoAccess.getState().disable();
                navigate(accountLanding(signedIn), {
                  replace: true,
                });
              } catch {
                /* The inline error gives the next action. */
              }
            })}
          >
            <label className="auth-field">
              Email address
              <input
                {...register('email')}
                type="email"
                autoComplete="username"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
              />
            </label>
            {errors.email && (
              <p className="auth-error" id="login-email-error">
                {errors.email.message}
              </p>
            )}
            <PasswordField
              label="Password"
              field={{
                ...register('password'),
                autoComplete: 'current-password',
                'aria-invalid': !!errors.password,
                'aria-describedby': errors.password ? 'login-password-error' : undefined,
              }}
            />
            {errors.password && (
              <p className="auth-error" id="login-password-error">
                {errors.password.message}
              </p>
            )}
            <Link to="/forgot-password" className="auth-align-end">
              Forgot password?
            </Link>
            {signIn.isError && (
              <p className="auth-error" role="alert">
                {accountError(signIn.error)}
              </p>
            )}
            <button className="landing-btn auth-full-btn" type="submit" disabled={signIn.isPending}>
              {signIn.isPending ? 'Signing in…' : 'Sign In'}{' '}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <>
            <p className="auth-note">
              Account sign-in is unavailable. The dashboard demo is open to explore.
            </p>
            <button
              className="auth-text-button"
              type="button"
              onClick={() => void availability.refetch()}
            >
              Retry account connection
            </button>
            <Link to="/forgot-password">Forgot password?</Link>
          </>
        )}
        <OpenDemo secondary />
        <div className="auth-card-divider">
          <h2>New to MindfulStep AI?</h2>
          <Link className="landing-btn secondary auth-full-btn" to="/onboarding/experience">
            <Compass size={17} aria-hidden="true" /> Start My Journey
          </Link>
          <Link className="auth-center" to="/onboarding/experience">
            Create Account
          </Link>
        </div>
      </section>
      <AnimatedWelcome
        rotate
        title={
          <>
            Welcome Back.
            <br />
            Let’s <em>Grow Together.</em>
          </>
        }
        description="Your journey towards healthier digital habits, meaningful learning and personal growth continues here."
      />
    </div>
  );
}
