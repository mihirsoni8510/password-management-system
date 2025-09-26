'use server';

import { createServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function getAdminData() {
  const supabase = createServerClient();
  
  // Get all tenants with their projects
  const { data: tenants, error: tenantsError } = await supabase
    .from('tenants')
    .select('*, projects(*, credentials(count))');

  if (tenantsError) {
    return { error: tenantsError.message };
  }

  // Get all users with their roles
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('*, tenant_members(tenant_id, role)');

  if (usersError) {
    return { error: usersError.message };
  }

  return {
    tenants,
    users,
  };
}

export async function createTenant(data: { name: string; description?: string }) {
  const supabase = createServerClient();
  
  const { data: tenant, error } = await supabase
    .from('tenants')
    .insert([data])
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/superadmin');
  return { tenant };
}

export async function updateTenant(id: string, data: { name: string; description?: string }) {
  const supabase = createServerClient();
  
  const { data: tenant, error } = await supabase
    .from('tenants')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/superadmin');
  return { tenant };
}

export async function deleteTenant(id: string) {
  const supabase = createServerClient();
  
  const { error } = await supabase
    .from('tenants')
    .delete()
    .eq('id', id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/superadmin');
  return { success: true };
}
