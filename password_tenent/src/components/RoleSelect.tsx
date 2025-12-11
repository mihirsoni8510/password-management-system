
interface RoleOption {
  value: string;
  label: string;
}

interface RoleSelectProps {
  options: ReadonlyArray<RoleOption> | RoleOption[];
  value?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  required?: boolean;
  defaultValue?: string;
}

export function RoleSelect({
  options,
  value,
  onChange,
  name,
  id,
  disabled = false,
  className = "",
  required = false,
  defaultValue
}: RoleSelectProps) {
  return (
    <select
      id={id}
      name={name}
      required={required}
      className={`border rounded px-3 py-2 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white ${className}`}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      disabled={disabled}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
