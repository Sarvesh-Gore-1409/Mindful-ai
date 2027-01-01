import { useRef, useState } from 'react';
import { KeyRound, Mail, UserRound, X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { CohortCards } from '@/features/auth/components/CohortCards';
import { cohortCards } from '@/features/auth/cohort-data';
import { PasswordField } from '@/features/auth/components/PasswordField';
import {
  accountError,
  accountLanding,
  useAccountAccess,
  useSignIn,
} from '@/features/auth/account-api';
import { emailLoginSchema, nameLoginSchema } from '@/features/auth/account-validation';
import {
  openDashboardDemo,
  resetDashboardPreview,
  useDemoAccess,
} from '@/features/auth/dashboard-access';
import type { Experience } from '@/features/onboarding/experience-data';
import { Robot } from '@/features/genz/Robot';
import '@/features/genz/buddy.css';
import '@/features/adaptive/RobotTheme.css';

export function LoginPage() {
  const { availability, account } = useAccountAccess();
  const [cohort, setCohort] = useState<Experience>();
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLElement>(null);
  if (account.data) return <Navigate to={accountLanding} replace />;

  return (
    <section className="auth-card auth-entry" ref={setPortal} aria-labelledby="login-title">
      <header className="auth-entry-heading">
        <h1 id="login-title">
          Welcome <em>back.</em>
        </h1>
        <p>Choose your experience to sign in.</p>
      </header>
      <CohortCards
        login
        onSelect={(id) => {
          if (document.activeElement instanceof HTMLElement)
            trigger.current = document.activeElement;
          setCohort(id);
        }}
      />
      <p className="auth-center">
        New to MindfulStep? <Link to="/register">Create an account</Link> ·{' '}
        <Link to="/forgot-password">Forgot password?</Link>
      </p>
      <DialogPrimitive.Root
        open={cohort !== undefined}
        onOpenChange={(open) => {
          if (!open) setCohort(undefined);
        }}
      >
        <DialogPrimitive.Portal container={portal}>
          <DialogPrimitive.Overlay className="auth-modal-overlay" />
          <DialogPrimitive.Content
            className="auth-modal auth-card"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              trigger.current?.focus();
            }}
          >
            <DialogPrimitive.Close className="auth-modal-close" aria-label="Close sign-in dialog">
              <X size={20} aria-hidden="true" />
            </DialogPrimitive.Close>
            <div className="auth-modal-mascot">
              <DialogPrimitive.Description className="auth-speech-bubble">
                Beep-boop! Welcome back, friend! Enter your name and password so I can open your
                customized dashboard!
              </DialogPrimitive.Description>
              <div className="theme-robot">
                <Robot state="greeting" />
              </div>
            </div>
            {cohort && (
              <>
                <DialogPrimitive.Title>{cohortCards[cohort].login}</DialogPrimitive.Title>
                {availability.isPending ? (
                  <p role="status">Checking account availability…</p>
                ) : availability.data ? (
                  <LoginForm cohort={cohort} />
                ) : (
                  <DemoLogin cohort={cohort} retry={() => void availability.refetch()} />
                )}
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </section>
  );
}

function LoginForm({ cohort }: { cohort: Experience }) {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [useEmail, setUseEmail] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<z.infer<typeof nameLoginSchema>>({
    resolver: zodResolver(useEmail ? emailLoginSchema : nameLoginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  return (
    <form
      className="auth-form"
      noValidate
      onSubmit={handleSubmit(async ({ identifier, password }) => {
        try {
          await signIn.mutateAsync(
            useEmail
              ? { email: identifier, password }
              : { name: identifier, experience: cohort, password },
          );
          reset();
          signIn.reset();
          resetDashboardPreview();
          useDemoAccess.getState().disable();
          navigate(accountLanding, { replace: true });
        } catch {
          // The form displays the normalized error.
        }
      })}
    >
      <label className="auth-field">
        <span className="auth-field-label">
          {useEmail ? (
            <Mail size={15} aria-hidden="true" />
          ) : (
            <UserRound size={15} aria-hidden="true" />
          )}
          {useEmail ? 'Email address' : 'Full name'}
        </span>
        <input
          {...register('identifier')}
          type={useEmail ? 'email' : 'text'}
          placeholder={useEmail ? 'Enter your email address' : 'Enter your name'}
          autoComplete="username"
          autoCapitalize={useEmail ? 'none' : 'words'}
          aria-invalid={!!errors.identifier}
          aria-describedby={errors.identifier ? 'login-identifier-error' : undefined}
        />
      </label>
      {errors.identifier && (
        <p className="auth-error" id="login-identifier-error">
          {errors.identifier.message}
        </p>
      )}
      <PasswordField
        label="Password"
        field={{
          ...register('password'),
          placeholder: 'Enter your password',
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
      <div className="auth-modal-options">
        <button
          className="auth-text-button"
          type="button"
          disabled={signIn.isPending}
          onClick={() => {
            setUseEmail(!useEmail);
            reset();
            signIn.reset();
            window.requestAnimationFrame(() => setFocus('identifier'));
          }}
        >
          {useEmail ? 'Use name instead' : 'Use email instead'}
        </button>
        <Link to="/forgot-password">Forgot password?</Link>
      </div>
      {signIn.isError && (
        <p className="auth-error" role="alert">
          {accountError(signIn.error)}
        </p>
      )}
      <button
        className="landing-btn auth-full-btn auth-submit"
        type="submit"
        disabled={signIn.isPending}
      >
        {signIn.isPending ? 'Signing in…' : 'Unlock My Dashboard'}{' '}
        <KeyRound size={17} aria-hidden="true" />
      </button>
    </form>
  );
}

function DemoLogin({ cohort, retry }: { cohort: Experience; retry: () => void }) {
  const navigate = useNavigate();
  return (
    <form
      className="auth-form"
      onSubmit={(event) => {
        event.preventDefault();
        const nickname = String(new FormData(event.currentTarget).get('nickname') ?? '').trim();
        openDashboardDemo(cohort, nickname || 'Guest');
        navigate('/dashboard?demo=1');
      }}
    >
      <p className="auth-note">
        Account sign-in is unavailable. Use a nickname to try this dashboard in a demo.
      </p>
      <label className="auth-field">
        Demo nickname{' '}
        <input name="nickname" required maxLength={80} placeholder="Enter a nickname" />
      </label>
      <button className="landing-btn auth-full-btn auth-submit" type="submit">
        Open Demo Dashboard
      </button>
      <button className="auth-text-button" type="button" onClick={retry}>
        Retry account connection
      </button>
    </form>
  );
}
