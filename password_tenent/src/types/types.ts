export interface Project {
  id?: string;
  tenant_id: string;
  name: string;
  client_name?: string;
  start_date?: string;
  created_at?: string
  updated_at?: string
  description?: string
}


export interface Tenant {
  id?: string;
  name: string;
  role?: string;
  projects?: Project[];
  description?: string
  created_at?: string
  updated_at?: string
}

export interface Credential {
  id: string;
  project_id: string;
  service_name: string;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
  url?: string | null;
  password?: string | null;
  email?: string | null;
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
  permission: 'view' | 'edit' | 'delete';
  granted_at?: string | null;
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

export type CredentialPermissionModalProps = {
  credentialId: string;
  credential: Credential;
  users: User[];
  onGrant: (result: GrantResult) => void;
  onCancel?: () => void;
  isLoadingUsers?: boolean;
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

export type ProjectPermissionRecord = {
  project_id: string;
  user_id: string;
  role: 'view' | 'manage';
  granted_at: string;
};

export interface ProjectPermissionModalProps {
  projectId: string;
  users: User[];
  onClose?: () => void;
  inline?: boolean;
  className?: string;
  open?: boolean;
  fixedRole?: Role;
}

export type Role = "view" | "manage";

export interface TenantUser {
  user_id: string | null;
  role: string;
  email: string;
  status?: string;
  permission?: string;
  projects?: string;
}

export type Profile = {
  id: string;
  email: string;
  full_name: string;
};


export type PermissionWithUser = PermissionRecord & {
  profiles?: Profile;
};

export type UsePermissionsResult = {
  permissions: PermissionWithUser[];
  isLoading: boolean;
  createPermission: (data: {
    user_id: string;
    credential_id: string;
    can_view: boolean;
    can_edit: boolean;
    can_delete: boolean;
    optimisticProfile?: {
      email: string;
      full_name: string;
    };
  }) => Promise<PermissionRecord>;
  updatePermission: (data: {
    id: string;
    updates: {
      can_view: boolean;
      can_edit: boolean;
      can_delete: boolean;
    };
  }) => Promise<PermissionRecord>;
  deletePermission: (id: string) => Promise<void>;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
};

export interface CredentialsTableProps {
  credentials: Credential[];
  isLoading: boolean;
  isAdminOrSuperAdmin: boolean;
  onEdit: (cred: Credential) => void;
  onDelete: (cred: Credential) => void;
  onManagePermissions: (cred: Credential) => void;
}

export interface ProjectMetadataProps {
  project: Project;
  isAdminOrSuperAdmin: boolean;
  onEdit: () => void;
  onAssignUsers: (users: User[]) => void;
}

export type AggregatedPermission = {
  id: string
  user_id: string
  credential_id: string
  can_view: boolean
  can_edit: boolean
  can_delete: boolean
  created_at?: string | null
  updated_at?: string | null
  profiles?: { id: string; email: string; full_name?: string }
}

// Types
export interface TokenResponse {
  access_token: string | null;
  refresh_token: string | null;
  type: string | null;
  expires_in: string | null;
  token_type: string | null;
}

export interface AuthState {
  loading: boolean;
  tokenValid: boolean;
  errorMessage: string | null;
  tokens: TokenResponse | null;
}

export interface TenantMembership {
  role: string;
  tenant_id: string;
}

export interface UserData {
  id: string;
  email: string;
  role: string;
  email_confirmed_at: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  status: string;
}

export type RoleType = 'super_admin' | 'admin' | 'user';

export interface UserRowProps {
  user: TenantUser;
  currentUserId: string | null;
  isSuperAdmin: boolean;
  deletingId: string | null;
  onDeleteUser: (userId: string) => void;
  onRemovePending: (email: string) => void;
}

export type UserRole = 'user' | 'admin'

export interface AuthUser {
  id: string
  email: string
}
