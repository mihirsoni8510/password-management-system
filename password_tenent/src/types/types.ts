export interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  created_at: string;
}

export interface Tenant {
  id: string;
  name: string;
  role?: string;
  projects?: Project[];
}

