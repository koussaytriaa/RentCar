import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { champ, champErreur, label as labelClass } from "../../styles";

// options : ["Essence", ...] ou [{ value, label }, ...]
export default function Select({ label, error, options = [], placeholder, id, className = "", ...props }) {
  const autoId = useId();
  const selectId = id || autoId;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={selectId} className={labelClass}>
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${selectId}-erreur` : undefined}
          className={`${champ} h-12 appearance-none pr-10 ${error ? champErreur : ""}`}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((opt) => {
            const { value, label: text } = typeof opt === "string" ? { value: opt, label: opt } : opt;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted"
        />
      </div>
      {error && (
        <p id={`${selectId}-erreur`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
