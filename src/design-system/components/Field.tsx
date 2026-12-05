import { forwardRef, useId, useState } from "react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import "./Field.css";

/** Label above a control. `caps` is the small uppercase style used for secondary fields. */
interface FieldProps {
  label: string;
  labelStyle?: "default" | "caps";
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

export function Field({ label, labelStyle = "default", htmlFor, className, children }: FieldProps) {
  return (
    <div className={["ds-field", className].filter(Boolean).join(" ")}>
      <label className={`ds-field__label ds-field__label--${labelStyle}`} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

type ControlBase = { label?: string; labelStyle?: "default" | "caps"; fieldClassName?: string };

function withField(
  props: ControlBase,
  id: string,
  control: ReactNode
) {
  if (!props.label) return control;
  return (
    <Field label={props.label} labelStyle={props.labelStyle} htmlFor={id} className={props.fieldClassName}>
      {control}
    </Field>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & ControlBase>(
  function Input({ label, labelStyle, fieldClassName, className, id, ...rest }, ref) {
    const auto = useId();
    const inputId = id ?? auto;
    return withField(
      { label, labelStyle, fieldClassName },
      inputId,
      <input ref={ref} id={inputId} className={["ds-control", className].filter(Boolean).join(" ")} {...rest} />
    );
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & ControlBase>(
  function Textarea({ label, labelStyle, fieldClassName, className, id, rows = 3, ...rest }, ref) {
    const auto = useId();
    const areaId = id ?? auto;
    return withField(
      { label, labelStyle, fieldClassName },
      areaId,
      <textarea
        ref={ref}
        id={areaId}
        rows={rows}
        className={["ds-control", "ds-control--textarea", className].filter(Boolean).join(" ")}
        {...rest}
      />
    );
  }
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & ControlBase>(
  function Select({ label, labelStyle, fieldClassName, className, id, children, ...rest }, ref) {
    const auto = useId();
    const selectId = id ?? auto;
    return withField(
      { label, labelStyle, fieldClassName },
      selectId,
      <select ref={ref} id={selectId} className={["ds-control", className].filter(Boolean).join(" ")} {...rest}>
        {children}
      </select>
    );
  }
);

/** Password input with a Show/Hide button, plus an optional hint line under it (linked for screen readers). */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & ControlBase & { hint?: string }
>(function PasswordInput({ label, labelStyle, fieldClassName, className, id, hint, ...rest }, ref) {
  const auto = useId();
  const inputId = id ?? auto;
  const hintId = `${inputId}-hint`;
  const [shown, setShown] = useState(false);
  const describedBy = [rest["aria-describedby"], hint ? hintId : undefined].filter(Boolean).join(" ") || undefined;
  return withField(
    { label, labelStyle, fieldClassName },
    inputId,
    <>
      <div className="ds-password">
        <input
          ref={ref}
          id={inputId}
          type={shown ? "text" : "password"}
          className={["ds-control", "ds-password__input", className].filter(Boolean).join(" ")}
          {...rest}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="ds-password__toggle"
          aria-label={shown ? "Hide password" : "Show password"} // starts with the visible word, so voice control still works
          aria-pressed={shown}
          aria-controls={inputId}
          onClick={() => setShown((s) => !s)}
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="ds-field__hint">
          {hint}
        </p>
      )}
    </>
  );
});
