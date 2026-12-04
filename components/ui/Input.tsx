import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = '', id, ...props }, ref) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const message = error || helperText;
    const describedBy = [props['aria-describedby'], message && fieldId + '-message'].filter(Boolean).join(' ');
    return (
      <div className="w-full min-w-0">
        {label && <label htmlFor={fieldId} className="mb-1 block text-sm font-medium">{label}</label>}
        <input {...props} id={fieldId} ref={ref} className={`field ${className}`}
          aria-invalid={error ? true : props['aria-invalid']} aria-describedby={describedBy || undefined} />
        {message && <p id={fieldId + '-message'} className={`mt-1 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{message}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className = '', id, ...props }, ref) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    return (
      <div className="w-full min-w-0">
        {label && <label htmlFor={fieldId} className="mb-1 block text-sm font-medium">{label}</label>}
        <select {...props} id={fieldId} ref={ref} className={`field ${className}`}
          aria-invalid={error ? true : props['aria-invalid']} aria-describedby={error ? fieldId + '-message' : props['aria-describedby']}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {error && <p id={fieldId + '-message'} className="mt-1 text-sm text-danger">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
