const steps = [
  'Choose Experience',
  'Create Account',
  'Meet Your Companion',
  'Personalize Your Journey',
];

export function AccountProgress({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <ol className="auth-stepper" aria-label="Account setup progress">
      {steps.map((label, index) => (
        <li key={label} aria-current={current === index ? 'step' : undefined}>
          {label}
        </li>
      ))}
    </ol>
  );
}
