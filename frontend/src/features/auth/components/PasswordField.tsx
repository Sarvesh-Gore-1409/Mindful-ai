import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordField({
  label,
  field,
  requirements,
}: {
  label: string;
  field: InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> };
  requirements?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password">
        <input {...field} id={id} type={visible ? 'text' : 'password'} />
        <button
          type="button"
          className="auth-icon-btn"
          aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {requirements && (
        <p className="auth-requirements" aria-live="polite">
          {requirements}
        </p>
      )}
    </div>
  );
}
