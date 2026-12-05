import { forwardRef, useId } from "react";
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
