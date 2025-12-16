import { CustomSelect, SelectOption } from "@/components/Settings/CustomSelect";

interface RoleSelectProps {
  options: ReadonlyArray<SelectOption> | SelectOption[];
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
    <CustomSelect
      options={options as SelectOption[]}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      disabled={disabled}
      placeholder="Select role"
      className={className}
      name={name}
      id={id}
      required={required}
    />
  );
}
