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

  // Assign current user as tenant owner/super_admin via membership table
  const { error: memberError } = await supabase
    .from('tenant_members')
    .insert([{ tenant_id: newTenant.id, user_id: user.id, role: 'super_admin' }])

  if (memberError) {
    throw new Error(memberError.message)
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
