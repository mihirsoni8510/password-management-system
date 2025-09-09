export interface Project {
  id: string;
  tenant_id: string;
  name: string;
  client_name: string ;
  start_date: string ;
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