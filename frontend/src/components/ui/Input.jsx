import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

function Input({
  id,
  label,
  type = "text",
  error,
  helperText,
  className = "",
  ref,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";

  const inputType =
    isPassword && showPassword ? "text" : type;

  const messageId = `${inputId}-message`;

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-semibold text-charcoal"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <input
          {...props}
          ref={ref}
          id={inputId}
          type={inputType}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error || helperText ? messageId : undefined
          }
          className={`
            min-h-12 w-full rounded-lg border
            bg-surface px-4 py-3 text-sm text-charcoal
            placeholder:text-muted
            transition-colors duration-200
            focus:border-primary focus:outline-none
            focus:ring-2 focus:ring-primary/20
            disabled:cursor-not-allowed disabled:opacity-60
            ${isPassword ? "pr-12" : ""}
            ${error ? "border-error" : "border-border"}
            ${className}
          `}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() =>
              setShowPassword((previous) => !previous)
            }
            aria-label={
              showPassword ? "Hide password" : "Show password"
            }
            aria-controls={inputId}
            disabled={props.disabled}
            className="
              absolute inset-y-0 right-0
              flex w-12 items-center justify-center
              rounded-r-lg text-muted hover:text-primary
            "
          >
            {showPassword ? (
              <EyeOff size={19} aria-hidden="true" />
            ) : (
              <Eye size={19} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {(error || helperText) && (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={`text-xs ${
            error ? "text-error" : "text-muted"
          }`}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
}

export default Input;