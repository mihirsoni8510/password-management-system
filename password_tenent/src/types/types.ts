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
  url?: string;
  email?: string;
  password?: string;
  created_at: string;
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
