import { useState } from 'react';
import { ArrowRight, Mail, Rocket, UserRound } from 'lucide-react';
import { CohortCards } from '@/features/auth/components/CohortCards';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatedWelcome } from '@/features/auth/components/AnimatedWelcome';
import { PasswordField } from '@/features/auth/components/PasswordField';
import {
  accountError,
  accountLanding,
  useAccountAccess,
  useCreateAccount,
} from '@/features/auth/account-api';
import { registrationSchema } from '@/features/auth/account-validation';
import {
  openDashboardDemo,
  resetDashboardPreview,
  useDemoAccess,
} from '@/features/auth/dashboard-access';
import {
  experienceOptions,
  experienceRoutes,
  type Experience,
} from '@/features/onboarding/experience-data';
import { useJourney } from '@/features/onboarding/journey.store';

const demoSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(1, 'Enter a nickname for the demo.')
    .max(80, 'Use 80 characters or fewer.'),
  eligible: z.boolean().refine(Boolean, 'Confirm that you’re 18 or older to continue.'),
  agreed: z.boolean().refine(Boolean, 'Accept the demo terms and privacy notice to continue.'),
});

export function GenZAuthPage() {
  return <RegisterPage fixedExperience="genZ" />;
}

export function RegisterPage({ fixedExperience }: { fixedExperience?: Experience }) {
  const { experience: slug } = useParams();
  const access = useAccountAccess();
  const navigate = useNavigate();
  const selected = useJourney((state) => state.experience);
  const routeExperience =
    fixedExperience ?? experienceRoutes.find(([, route]) => route === slug)?.[0];
  const [selection, setSelection] = useState<Experience>();
  const experience = selection ?? routeExperience ?? selected ?? undefined;
  if (slug && !routeExperience) return <Navigate to="/register" replace />;
  if (access.account.data) return <Navigate to={accountLanding} replace />;
  const option = experienceOptions[experience ?? 'freely'];

  return (
    <div className="auth-signup">
      <header className="auth-entry-heading">
        <h1>
          Create your <em>MindfulStep account.</em>
        </h1>
        <p>Choose the experience that fits how you want to learn and grow.</p>
      </header>
      <fieldset className="auth-cohort-picker">
        <legend className="sr-only">Choose your experience</legend>
        <CohortCards selected={experience} onSelect={setSelection} />
      </fieldset>
      <div className="auth-split auth-register">
        <section className="auth-card auth-form-pane">
          <h2>Your account details</h2>
          {access.availability.isPending ? (
            <p role="status">Checking account availability…</p>
          ) : access.availability.data ? (
            <AccountForm experience={experience} />
          ) : (
            <DemoForm experience={experience} />
          )}
          {experience === 'freely' && access.availability.data && (
            <button
              className="landing-btn secondary auth-full-btn"
              type="button"
              onClick={() => {
                openDashboardDemo('freely', 'Guest');
                navigate('/dashboard?demo=1');
              }}
            >
              Explore as a guest
            </button>
          )}
          <p className="auth-center">
            Already have an account?{' '}
            <Link to="/login">
              Sign In here <span aria-hidden="true">🔑</span>
            </Link>
          </p>
        </section>
        <AnimatedWelcome
          title={<em>{option.subtitle}</em>}
          description={option.welcome}
          illustration={option.picture}
        />
      </div>
    </div>
  );
}

function AccountForm({ experience }: { experience?: Experience }) {
  const navigate = useNavigate();
  const create = useCreateAccount();
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof registrationSchema>>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      nickname: '',
      email: '',
      password: '',
      confirm: '',
      eligible: false,
      agreed: false,
    },
  });
  const password = useWatch({ control, name: 'password' });
  return (
    <form
      className="auth-form"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        if (!experience) return;
        try {
          const account = await create.mutateAsync({
            name: values.nickname,
            email: values.email,
            password: values.password,
            experience,
            adult: values.eligible,
            terms: values.agreed,
          });
          reset();
          create.reset();
          resetDashboardPreview();
          useDemoAccess.getState().disable();
          useJourney.getState().selectExperience(account.experience);
          useJourney.getState().createProfile(account.name);
          navigate(accountLanding, { replace: true });
        } catch {
          /* Display the normalized response in the form. */
        }
      })}
    >
      <label className="auth-field">
        <span className="auth-field-label">
          <UserRound size={15} aria-hidden="true" /> Full name
        </span>
        <input
          placeholder="e.g., Yuvraj"
          {...register('nickname')}
          autoComplete="name"
          aria-invalid={!!errors.nickname}
          aria-describedby={errors.nickname ? 'register-name-error' : undefined}
        />
      </label>
      {errors.nickname && (
        <p className="auth-error" id="register-name-error">
          {errors.nickname.message}
        </p>
      )}
      <label className="auth-field">
        <span className="auth-field-label">
          <Mail size={15} aria-hidden="true" /> Email / Gmail address
        </span>
        <input
          placeholder="e.g., yuvraj@gmail.com"
          {...register('email')}
          type="email"
          autoComplete="username"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
        />
      </label>
      {errors.email && (
        <p className="auth-error" id="register-email-error">
          {errors.email.message}
        </p>
      )}
      <PasswordField
        label="Password"
        field={{
          ...register('password'),
          autoComplete: 'new-password',
          'aria-invalid': !!errors.password,
          'aria-describedby': errors.password ? 'register-password-error' : undefined,
        }}
        requirements={
          password.length < 12
            ? 'Use at least 12 characters.'
            : 'Minimum length met. Use a unique passphrase.'
        }
      />
      {errors.password && (
        <p className="auth-error" id="register-password-error">
          {errors.password.message}
        </p>
      )}
      <PasswordField
        label="Confirm password"
        field={{
          ...register('confirm'),
          autoComplete: 'new-password',
          'aria-invalid': !!errors.confirm,
          'aria-describedby': errors.confirm ? 'register-confirm-error' : undefined,
        }}
      />
      {errors.confirm && (
        <p className="auth-error" id="register-confirm-error">
          {errors.confirm.message}
        </p>
      )}
      <Terms />
      <label className="auth-check">
        <input
          type="checkbox"
          {...register('eligible')}
          aria-describedby={errors.eligible ? 'register-adult-error' : undefined}
        />{' '}
        I’m 18 or older.
      </label>
      {errors.eligible && (
        <p className="auth-error" id="register-adult-error">
          {errors.eligible.message}
        </p>
      )}
      <label className="auth-check">
        <input
          type="checkbox"
          {...register('agreed')}
          aria-describedby={errors.agreed ? 'register-terms-error' : undefined}
        />{' '}
        I accept the terms and privacy notice.
      </label>
      {errors.agreed && (
        <p className="auth-error" id="register-terms-error">
          {errors.agreed.message}
        </p>
      )}
      {create.isError && (
        <p className="auth-error" role="alert">
          {accountError(create.error)}
        </p>
      )}
      {!experience && (
        <p className="auth-requirements">Choose an experience above to launch your dashboard.</p>
      )}
      <button
        className="landing-btn auth-full-btn auth-submit"
        type="submit"
        disabled={!experience || create.isPending}
      >
        {create.isPending ? 'Creating your account…' : 'Create My Account & Launch'}
        <Rocket size={17} aria-hidden="true" />
      </button>
    </form>
  );
}

function DemoForm({ experience }: { experience?: Experience }) {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof demoSchema>>({
    resolver: zodResolver(demoSchema),
    defaultValues: { nickname: '', eligible: false, agreed: false },
  });
  return (
    <form
      className="auth-form"
      onSubmit={handleSubmit(({ nickname }) => {
        if (!experience) return;
        openDashboardDemo(experience, nickname);
        navigate('/dashboard?demo=1');
      })}
    >
      <p className="auth-note">Demo registration. Use a nickname to personalize this tab.</p>
      <label className="auth-field">
        Preferred name for the demo
        <input
          {...register('nickname')}
          maxLength={80}
          aria-invalid={!!errors.nickname}
          aria-describedby={errors.nickname ? 'demo-name-error' : undefined}
        />
      </label>
      {errors.nickname && (
        <p className="auth-error" id="demo-name-error">
          {errors.nickname.message}
        </p>
      )}
      <Terms demo />
      <label className="auth-check">
        <input
          type="checkbox"
          {...register('eligible')}
          aria-describedby={errors.eligible ? 'demo-adult-error' : undefined}
        />{' '}
        I’m 18 or older.
      </label>
      {errors.eligible && (
        <p className="auth-error" id="demo-adult-error">
          {errors.eligible.message}
        </p>
      )}
      <label className="auth-check">
        <input
          type="checkbox"
          {...register('agreed')}
          aria-describedby={errors.agreed ? 'demo-terms-error' : undefined}
        />{' '}
        I accept the demo terms and privacy notice.
      </label>
      {errors.agreed && (
        <p className="auth-error" id="demo-terms-error">
          {errors.agreed.message}
        </p>
      )}
      <button
        className="landing-btn auth-full-btn auth-submit"
        type="submit"
        disabled={!experience}
      >
        Create My Demo Profile <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}

function Terms({ demo = false }: { demo?: boolean }) {
  return (
    <details className="auth-terms">
      <summary>{demo ? 'Demo terms and privacy' : 'Terms and privacy notice'}</summary>
      <p>
        {demo
          ? 'Your nickname and preferences stay in this tab.'
          : 'MindfulStep uses your email to sign you in and stores the preferences you choose to save. Browser activity requires separate consent. Accounts are for adults.'}{' '}
        Career and learning suggestions are for exploration.
      </p>
    </details>
  );
}
