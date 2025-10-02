'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

type Tenant = {
  id?: string
  name: string
  description?: string
  created_at?: string
  updated_at?: string
}

export async function createTenant(tenant: { name: string; description?: string }) {
  const supabase = await createServerClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError) throw new Error(userError.message)
  if (!user) throw new Error('Not authenticated')

  const { data: newTenant, error } = await supabase
    .from('tenants')
    .insert([{ name: tenant.name }])
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }


  revalidatePath('/dashboard')
  revalidatePath('/superadmin')
  return newTenant
}

export async function updateTenant(id: string, updates: Partial<Tenant>) {
  const supabase =await createServerClient()
  const { data, error } = await supabase
    .from('tenants')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/dashboard')
  revalidatePath(`/dashboard/${id}`)
  revalidatePath('/superadmin')
  return data
}

export async function deleteTenant(id: string) {
  const supabase =await  createServerClient()
  const { error } = await supabase
    .from('tenants')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/dashboard')
  revalidatePath('/superadmin')
}

export async function getTenant(id: string) {
  const supabase =await  createServerClient()
  const { data, error } = await supabase
    .from('tenants')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function getTenants() {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('tenants')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function getTenantUsers(tenantId: string) {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('tenant_users')
    .select('*, users(*)')
    .eq('tenant_id', tenantId)

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// Returns tenants that the current authenticated user has membership to, along with their role
export async function getMyTenants(): Promise<Array<{
  id: string
  name: string
  description: string | null
  role: string
}>> {
  const supabase = await createServerClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    // No session (e.g., during /login). Return empty list so callers can handle gracefully.
    return []
  }

  // Join tenant_members with tenants to get tenant info and role per membership
  const { data, error } = await supabase
    .from('tenant_members')
    .select('role, tenant:tenants(*)')
    .eq('user_id', user.id)

  if (error) {
    throw new Error(error.message)
  }

  // Define the shape of rows returned by the join
  type TenantRecord = {
    id: string
    name: string
    description: string | null
  }
  type TenantMemberWithTenant = {
    role: string
    // Supabase may return an embedded relation as an object or an array depending on the relationship
    tenant: TenantRecord | TenantRecord[] | null
  }

  // Flatten the result to a uniform array: { id, name, description, role }
  const flattened = ((data || []) as TenantMemberWithTenant[])
    .filter((row) => !!row.tenant && (Array.isArray(row.tenant) ? row.tenant.length > 0 : true))
    .map((row) => {
      const t = Array.isArray(row.tenant) ? row.tenant[0] : row.tenant!
      return {
        id: t.id,
        name: t.name,
        description: t.description ?? null,
        role: row.role,
      }
    })

  return flattened
}

