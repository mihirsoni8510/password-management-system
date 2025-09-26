export interface Project {
  id: string;
  tenant_id: string;
  name: string;
  client_name: string;
  start_date: string;
}

export interface Tenant {
  id: string;
  name: string;
  role?: string;
  projects?: Project[];
}

export interface Credential {
  id: string;
  project_id: string;
  service_name: string;
  url?: string | null;
  email?: string | null;
  username?: string | null;
  password: string;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string;
}

export type TenantMember = {
  id: string;
  tenant_id: string;
  user_id: string;
  role: "super_admin" | "admin" | "user";
};

export type CredentialPermission = {
  id: string;
  credential_id: string;
  user_id: string;
  permission: string;
  granted_by: string;
};

export interface Permission {
  id: string;
  user_id: string;
  permission: string;
  users?: {
    email?: string;
  };
}

export type TenantMemberWithUser = {
  user_id: string;
  role: string;
  "auth.users"?: {
    id: string;
    email: string | null;
    user_metadata: Record<string, unknown>;
  } | null;
};

export type User = { id: string; name: string; email: string };
export type GrantResult = Permission | { success: boolean; message?: string };

export type InvitePayload = {
  email: string;
  role: string;
  permission: string;
  invitedById: string;
  tenantId?: string;
};

export interface CreateProjectModalProps {
  open: boolean;
  project: Project | null;
  tenantId: string | null;
  onClose: () => void;
  onSaved: (project: Project) => void;
}

export interface CreateTenantModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tenant: Tenant) => void;
  tenant?: Tenant | null;
}

export type GrantPermissionModalProps = {
  credentialId: string;
  credential: Credential;
  users: User[];
  onGrant: (result: GrantResult) => void;
  onCancel?: () => void;
};

export type InviteUserModalProps = {
  open: boolean;
  onClose: () => void;
  tenantId?: string;
};

export interface CreateCredentialsModalProps {
  open: boolean;
  credential: Credential | null;
  projectId: string;
  onClose: () => void;
  onSaved: (credential: Credential) => void;
}

export interface PermissionRecord {
  id: string;
  user_id: string;
  credential_id: string;
  can_view: boolean;
  can_edit: boolean;
  can_delete: boolean;
  created_at: string;
  updated_at: string;
  profiles?: {
    id: string;
    email: string;
    full_name: string;
  };
};
