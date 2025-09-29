'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

type User = {
  id: string
  email: string
  full_name?: string
  avatar_url?: string
  created_at?: string
  updated_at?: string
}

type Invitation = {
  id?: string
  email: string
  tenant_id: string
  role: string
  invited_by: string
  created_at?: string
}

export async function inviteUser(invitation: Omit<Invitation, 'id' | 'created_at'>) {
  const supabase = await  createServerClient()
  const { data, error } = await supabase
    .from('invitations')
    .insert([invitation])
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  // TODO: Send invitation email
  
  revalidatePath(`/dashboard/${invitation.tenant_id}/settings`)
  return data
}

export async function getInvitations(tenantId: string) {
  const supabase =await createServerClient()
  const { data, error } = await supabase
    .from('invitations')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function deleteInvitation(id: string, tenantId: string) {
  const supabase = await  createServerClient()
  const { error } = await supabase
    .from('invitations')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/${tenantId}/settings`)
}

export async function getCurrentUser() {
  const supabase = await createServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error) {
    throw new Error(error.message)
  }

  if (!user) {
    return null
  }

  // Get additional user data from profiles table
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return {
    ...user,
    ...profile
  }
}

export async function updateUserProfile(userId: string, updates: Partial<User>) {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/dashboard/profile')
  return data
}
