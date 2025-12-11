import { User } from "@/types/types";

interface UserSelectProps {
  users: User[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  emptyMessage?: string;
  className?: string;
}

export function UserSelect({
  users,
  value,
  onChange,
  disabled = false,
  placeholder = "Select a user",
  emptyMessage = "No user found",
  className = "",
}: UserSelectProps) {
  const hasUsers = users.length > 0;

  return (
    <select
      className={`flex-1 p-2 border rounded ${!hasUsers ? "appearance-none" : ""} ${className}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled || !hasUsers}
    >
      {hasUsers ? (
        <>
          <option value="">{placeholder}</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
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
