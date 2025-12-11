import { User } from "@/types/types";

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
  required
}: UserSelectProps) {
  const hasUsers = users.length > 0;

  return (
    <select
      id={id}
      name={name}
      required={required}
      className={`flex-1 p-2 border rounded ${!hasUsers ? "appearance-none" : ""} ${className}`}
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      disabled={disabled || !hasUsers}
    >
      {hasUsers ? (
        <>
          <option value="">{placeholder}</option>
          {users.map((user) => (
            <option key={user.id} value={user.id ?? user.email}>
              {user.email}
            </option>
          ))}
        </>
      ) : (
        <option value="" disabled>
          {emptyMessage}
        </option>
      )}
    </select>
  );
}
