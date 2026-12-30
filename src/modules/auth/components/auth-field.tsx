"use client";

import { useState, type ReactNode } from "react";

type AuthFieldProps = {
  name: string;
  label: string;
  placeholder: string;
  autoComplete: string;
  type?: "text" | "email" | "password";
  hint?: ReactNode;
  describedBy?: string;
  error?: string;
};

export function AuthField({
  name, label, placeholder, autoComplete, type = "text", hint, describedBy, error,
}: AuthFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const password = type === "password";

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 lg:mb-1">
        <label htmlFor={name} className="text-sm font-semibold lg:text-[13px] lg:leading-[18px]">
          {label}
        </label>
        {hint && (!error || typeof hint !== "string") && (
          <span id={typeof hint === "string" ? name + "-help" : undefined} className="text-xs text-muted">{hint}</span>
        )}
      </div>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={password && revealed ? "text" : type}
          autoComplete={autoComplete}
          autoCapitalize={type === "text" ? "words" : "none"}
          spellCheck={false}
          placeholder={placeholder}
          required
          aria-invalid={!!error}
          aria-describedby={error || typeof hint === "string" ? name + "-help" : describedBy}
          className={`h-12 w-full rounded-xl border border-border bg-surface px-4 text-base placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none aria-invalid:border-primary lg:h-11 lg:text-sm ${password ? "pr-12" : ""}`}
        />
        {password && (
          <button
            type="button"
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-controls={name}
            className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-xl text-copy hover:text-primary"
            onClick={() => setRevealed(!revealed)}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M2 12Q12 -4 22 12Q12 28 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {revealed && <path d="M4 4l16 16" />}
            </svg>
          </button>
        )}
      </div>
      {error && (
        <p id={name + "-help"} className="mt-1.5 text-xs font-semibold text-primary">{error}</p>
      )}
    </div>
  );
}
