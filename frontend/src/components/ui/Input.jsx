import { useId } from "react";
import { champ, champErreur, label as labelClass } from "../../styles";

// Champ avec libellé visible, aide et message d'erreur relié (aria-describedby).
// as="textarea" pour un texte long ; `trailing` pour un bouton dans le champ (ex. afficher le mot de passe).
export default function Input({
  label,
  error,
  hint,
  id,
  as = "input",
  trailing,
  className = "",
  inputClassName = "",
  ...props
}) {
  const autoId = useId();
  const inputId = id || autoId;
  const describedBy = error ? `${inputId}-erreur` : hint ? `${inputId}-aide` : undefined;
  const Field = as;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className={labelClass}>
          {label}
        </label>
      )}
      <div className="relative">
        <Field
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${champ} ${as === "textarea" ? "min-h-28 py-3 leading-relaxed" : "h-12"} ${
            trailing ? "pr-12" : ""
          } ${error ? champErreur : ""} ${inputClassName}`}
          {...props}
        />
        {trailing && <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${inputId}-erreur`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-aide`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
