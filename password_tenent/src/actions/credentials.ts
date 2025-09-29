'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { Credential } from '@/types/types'

type Permission = {
  id?: string
  user_id: string
  credential_id: string
  can_view: boolean
  can_edit: boolean
  can_delete: boolean
  created_at?: string
  updated_at?: string
}

export async function createCredential(credential: Omit<Credential, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  const { data, error } = await supabase
    .from('credentials')
    .insert([
      {
        ...credential,
        created_by: user?.id,
        updated_by: user?.id,
      }
    ])
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/projects/${credential.project_id}/credentials`)
  return data as Credential
}

export async function updateCredential(
  id: string, 
  updates: Partial<Omit<Credential, 'id' | 'created_at' | 'created_by'>>
) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  const { data, error } = await supabase
    .from('credentials')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
      updated_by: user?.id
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  if (updates.project_id) {
    revalidatePath(`/dashboard/projects/${updates.project_id}/credentials`)
  }
  return data
}

export async function deleteCredential(id: string, projectId: string): Promise<void> {
  const supabase =await  createServerClient()
  const { error } = await supabase
    .from('credentials')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/projects/${projectId}/credentials`)
}

export async function getCredential(id: string): Promise<Credential> {
  const supabase =await createServerClient()
  const { data, error } = await supabase
    .from('credentials')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data as Credential
}

export async function getCredentials(projectId: string): Promise<Credential[]> {
  const supabase =await createServerClient()
  const { data, error } = await supabase
    .from('credentials')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data || []) as Credential[]
}

export async function getPermissions(credentialId: string, projectId: string) {
  const supabase =await  createServerClient()
  
  // First verify the credential belongs to the project
  const { data: credential, error: credentialError } = await supabase
    .from('credentials')
    .select('id')
    .eq('id', credentialId)
    .eq('project_id', projectId)
    .single()

  if (credentialError || !credential) {
    throw new Error('Credential not found or access denied')
  }

  // Get all permissions for this credential
  const { data: permissions, error } = await supabase
    .from('permissions')
    .select(`
      id,
      user_id,
      can_view,
      can_edit,
      can_delete,
      created_at,
      updated_at,
      profiles (
        id,
        email,
        full_name
      )
    `)
    .eq('credential_id', credentialId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return permissions || []
}

export async function createPermission(permission: Omit<Permission, 'id' | 'created_at' | 'updated_at'>) {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('permissions')
    .insert([permission])
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/credentials/${permission.credential_id}`)
  return data
}

export async function updatePermission(id: string, updates: Partial<Permission>) {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('permissions')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/credentials/${updates.credential_id}`)
  return data
}

export async function deletePermission(id: string, credentialId: string) {
  const supabase = await createServerClient()
  const { error } = await supabase
    .from('permissions')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/credentials/${credentialId}`)
}
