import React, { useRef } from 'react';
import {
  OTP_LENGTH,
  sanitizeOtpDigit,
  sanitizeOtpPaste,
} from '../../utils/otpInput';

interface CodeBoxesInputProps {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  length?: number;
  autoFocus?: boolean;
  ariaLabel?: string;
}

const boxClass =
  'w-10 h-12 md:w-12 md:h-12 text-center border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-base md:text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[#97F47D]/60 disabled:opacity-60';

// One box per digit (same look as the OTP screens). Supports typing, backspace and paste.
const CodeBoxesInput: React.FC<CodeBoxesInputProps> = ({
  value,
  onChange,
  disabled = false,
  length = OTP_LENGTH,
  autoFocus = false,
  ariaLabel = 'Verification code',
}) => {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // Empty boxes are kept as spaces so digits never shift position
  const digits = Array.from({ length }, (_, i) =>
    /\d/.test(value[i] ?? '') ? value[i] : ''
  );
  // Latest digits, updated synchronously so fast typing between renders isn't lost
  const latest = useRef<string[]>(digits);
  latest.current = digits;

  const emit = (next: string[]) => {
    latest.current = next;
    onChange(
      next
        .map((d) => d || ' ')
        .join('')
        .trimEnd()
    );
  };

  const setDigit = (index: number, raw: string) => {
    const digit = sanitizeOtpDigit(raw);
    const next = [...latest.current];
    next[index] = digit;
    emit(next);
    if (digit && index < length - 1) refs.current[index + 1]?.focus();
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === 'Backspace' && !latest.current[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
    if (e.key === 'ArrowRight' && index < length - 1)
      refs.current[index + 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = sanitizeOtpPaste(e.clipboardData.getData('text'), length);
    emit(pasted);
    const filled = pasted.filter(Boolean).length;
    refs.current[Math.min(filled, length - 1)]?.focus();
  };

  return (
    <div
      className="flex justify-between gap-2 md:gap-3"
      role="group"
      aria-label={ariaLabel}
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={1}
          aria-label={`${ariaLabel} digit ${index + 1}`}
          value={digit}
          autoFocus={autoFocus && index === 0}
          disabled={disabled}
          onChange={(e) => setDigit(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(e, index)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={boxClass}
        />
      ))}
    </div>
  );
};

export default CodeBoxesInput;
