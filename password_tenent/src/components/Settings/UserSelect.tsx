import { CustomSelect } from "@/components/Settings/CustomSelect";
import { cn } from "@/lib/utils";

export type SelectableUser = {
  id: string;
  email: string;
  name?: string;
};

interface UserSelectProps {
  users: SelectableUser[];
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  emptyMessage?: string;
  className?: string;
  name?: string;
  id?: string;
  required?: boolean;
  isLoading?: boolean;
}

export function UserSelect({
  users,
  value,
  onChange,
  disabled = false,
  placeholder = "Select a user",
  emptyMessage = "No user found",
  className = "",
  name,
  id,
  required,
  isLoading = false
}: UserSelectProps) {
  if (isLoading) {
    return (
      <div 
        className={cn(
          "flex items-center border rounded px-3 py-2 text-sm text-muted-foreground bg-muted/50 h-9",
          className
        )}
      >
        Loading users...
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center border rounded px-3 py-2 text-sm text-muted-foreground bg-muted/50 italic h-9",
          className
        )}
      >
        {emptyMessage}
      </div>
    );
  }

  const options = users.map(user => ({
    value: user.id ?? user.email, // Fallback to email if ID is missing (though ID should exist)
    label: user.email
  }));

  return (
    <CustomSelect
      options={options}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
      emptyMessage={emptyMessage}
      className={className}
      name={name}
      id={id}
      required={required}
    />
  );
}
