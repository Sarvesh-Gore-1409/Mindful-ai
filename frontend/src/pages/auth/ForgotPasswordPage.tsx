import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { AnimatedWelcome } from '@/features/auth/components/AnimatedWelcome';

export function ForgotPasswordPage() {
  return (
    <div className="auth-split">
      <section className="auth-card auth-form-pane">
        <p className="auth-tag">
          <KeyRound size={16} aria-hidden="true" /> Account recovery
        </p>
        <h1>
          Forgot your <em>password?</em>
        </h1>
        <p id="recovery-note">
          Email recovery is unavailable while the reset-email service is being configured.
        </p>
        <button
          type="button"
          className="landing-btn auth-full-btn"
          aria-describedby="recovery-note"
          disabled
        >
          Send Reset Link
        </button>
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
