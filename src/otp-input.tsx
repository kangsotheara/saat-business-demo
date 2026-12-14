import { useEffect, useRef, useState } from 'react';
import { otpLength, otpDigits } from './auth';

interface OtpProps {
  value: string;
  onChange: (digits: string) => void;
  invalid: boolean;
  disabled: boolean;
}

// One focus target lets mobile autofill and screen readers handle the entire code.
// The six visible cells mirror its value and native selection.
export function OtpInput({ value, onChange, invalid, disabled }: OtpProps) {
  const input = useRef<HTMLInputElement>(null);
  const [range, setRange] = useState([0, 0]);
  function selection(field: HTMLInputElement) {
    setRange([field.selectionStart ?? 0, field.selectionEnd ?? 0]);
  }
  useEffect(() => {
    if (invalid && !disabled) {
      input.current?.focus();
      input.current?.select();
    }
  }, [invalid, disabled]);
  const [start, end] = range;
  return (
    <div className="otp-cells" dir="ltr">
      <input
        ref={input}
        id="otp"
        type="text"
        autoFocus
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern={'[0-9]{' + otpLength + '}'}
        maxLength={otpLength}
        required
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={invalid ? 'auth-error' : undefined}
        value={value}
        onChange={(event) => {
          const field = event.currentTarget;
          const digits = otpDigits(field.value);
          const offset = otpDigits(field.value.slice(0, field.selectionStart ?? field.value.length)).length;
          onChange(digits);
          setRange([offset, offset]);
          if (field.value !== digits) {
            field.value = digits;
            field.setSelectionRange(offset, offset);
          }
        }}
        onSelect={(event) => selection(event.currentTarget)}
        onFocus={(event) => selection(event.currentTarget)}
        onClick={(event) => {
          const field = event.currentTarget;
          const bounds = field.getBoundingClientRect();
          const slot = Math.floor(((event.clientX - bounds.left) * otpLength) / bounds.width);
          const index = Math.max(0, Math.min(value.length, slot));
          field.setSelectionRange(index, Math.min(index + 1, value.length));
          selection(field);
        }}
        onPaste={(event) => {
          event.preventDefault();
          const digits = otpDigits(event.clipboardData.getData('text'));
          if (!digits) return;
          const field = event.currentTarget;
          if (digits.length === otpLength) field.select();
          const from = field.selectionStart ?? 0;
          const to = field.selectionEnd ?? from;
          const next = (value.slice(0, from) + digits + value.slice(to)).slice(0, otpLength);
          const index = Math.min(from + digits.length, next.length);
          field.value = next;
          field.setSelectionRange(index, index);
          setRange([index, index]);
          onChange(next);
        }}
      />
      {Array.from({ length: otpLength }, (_, index) => {
        const current = start === end ? index === Math.min(start, otpLength - 1) : index >= start && index < end;
        return (
          <span key={index} aria-hidden="true" data-active={current} data-filled={!!value[index]}>
            {value[index]}
          </span>
        );
      })}
    </div>
  );
}
