import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { type z } from 'zod';
import { accountError, useRequestPasswordReset } from '@/features/auth/account-api';
import { recoveryEmailSchema } from '@/features/auth/account-validation';
import { AnimatedWelcome } from '@/features/auth/components/AnimatedWelcome';

export function ForgotPasswordPage() {
  const request = useRequestPasswordReset();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof recoveryEmailSchema>>({
    resolver: zodResolver(recoveryEmailSchema),
    defaultValues: { email: '' },
  });
  return (
    <div className="auth-split">
      <section className="auth-card auth-form-pane">
        <p className="auth-tag">
          <KeyRound size={16} aria-hidden="true" /> Account recovery
        </p>
        <h1>
          Forgot your <em>password?</em>
        </h1>
        {request.isSuccess ? (
          <div className="stack" role="status">
            <h2>Check your email</h2>
            <p>
              If an account matches that email, a password reset link will be sent. The link is
              valid for 15 minutes.
            </p>
            <button
              type="button"
              className="landing-btn secondary self-start"
              onClick={() => request.reset()}
            >
              Try another email
            </button>
          </div>
        ) : (
          <>
            <p>Enter the email address you used to create your account.</p>
            <form
              className="auth-form"
              noValidate
              onSubmit={handleSubmit((input) => request.mutate(input))}
            >
              <label className="auth-field">
                <span className="auth-field-label">
                  <Mail size={15} aria-hidden="true" /> Email address
                </span>
                <input
                  {...register('email')}
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'recovery-email-error' : undefined}
                />
              </label>
              {errors.email && (
                <p className="auth-error" id="recovery-email-error" role="alert">
                  {errors.email.message}
                </p>
              )}
              {request.isError && (
                <p className="auth-error" role="alert">
                  {accountError(request.error)}
                </p>
              )}
              <button
                className="landing-btn auth-full-btn"
                disabled={request.isPending}
                type="submit"
              >
                {request.isPending ? 'Sending request…' : 'Send Reset Link'}
              </button>
            </form>
          </>
        )}
        <Link to="/login" className="auth-back">
          <ArrowLeft size={16} aria-hidden="true" /> Back to Login
        </Link>
      </section>
      <AnimatedWelcome
        title={
          <>
            Take a breath. <em>We’ll guide you.</em>
          </>
        }
        description="A calm place to restart your journey when you need it."
      />
    </div>
  );
}
