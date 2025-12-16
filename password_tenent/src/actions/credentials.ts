'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { AggregatedPermission, Credential } from '@/types/types'


export async function createCredential(credential: Omit<Credential, 'id' | 'created_at' | 'updated_at'>) {
  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from('credentials')
    .insert([
      {
        ...credential,
      }
    ])
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/project/${credential.project_id}/credentials`)
  return data as Credential
}

export async function updateCredential(
  id: string,
  updates: Partial<Omit<Credential, 'id' | 'created_at'>>
) {
  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from('credentials')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  if (updates.project_id) {
    revalidatePath(`/dashboard/project/${updates.project_id}/credentials`)
  }
  return data
}

export async function deleteCredential(id: string, projectId: string): Promise<void> {
  const supabase = await createServerClient()
  const { error } = await supabase
    .from('credentials')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/project/${projectId}/credentials`)
}

export async function getCredential(id: string): Promise<Credential> {
  const supabase = await createServerClient()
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
  const supabase = await createServerClient()

  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      console.error('Authentication error:', userError)
      return []
    }

    const { data: tenantMembers, error: roleError } = await supabase
      .from('tenant_members')
      .select('role')
      .eq('user_id', user.id)

    // If role check fails, treat as regular user
    const isAdmin = !roleError && tenantMembers?.some(m => m.role === 'admin' || m.role === 'super_admin')

    if (isAdmin) {
      // Admin users can see all credentials
      const { data, error } = await supabase
        .from('credentials')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching admin credentials:', error)
        return []
      }

      return (data || []) as Credential[]
    } else {
      const { data: permissions, error: permError } = await supabase
        .from('credential_permissions')
        .select('credential_id')
        .eq('user_id', user.id)

      if (permError) {
        console.error('Error fetching user permissions:', permError)
        return []
      }

      if (!permissions || permissions.length === 0) {
        return []
      }

      const credentialIds = permissions.map(p => p.credential_id)

      const { data, error } = await supabase
        .from('credentials')
        .select('*')
        .eq('project_id', projectId)
        .in('id', credentialIds)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching user credentials:', error)
        return []
      }

      return (data || []) as Credential[]
    }
  } catch (error) {
    console.error('Unexpected error in getCredentials:', error)
    return []
  }
}

export async function getPermissions(credentialId: string, projectId: string) {
  const supabase = await createServerClient()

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

  // Fetch raw permission rows from credential_permissions
  const { data: rawPerms, error } = await supabase
    .from('credential_permissions')
    .select(
      `id, credential_id, user_id, permission,tenant_id, granted_at`
    )
    .eq('credential_id', credentialId)

  if (error) {
    throw new Error(error.message)
  }

  // We do not have a 'profiles' table in this project. Skip denormalized user info.
  const profilesMap = new Map<string, { id: string; email: string; full_name?: string }>()

  // Aggregate per user into boolean flags expected by the client hooks
  const map = new Map<string, AggregatedPermission>()
  for (const row of rawPerms || []) {
    const key = `${row.credential_id}:${row.user_id}`
    const existing = map.get(key) || {
      id: key,
      credential_id: row.credential_id,
      user_id: row.user_id,
      can_view: false,
      can_edit: false,
      can_delete: false,
      created_at: row.granted_at ?? null,
      updated_at: row.granted_at ?? null,
      profiles: profilesMap.get(row.user_id),
    }
    if (row.permission === 'view') existing.can_view = true
    if (row.permission === 'edit') existing.can_edit = true
    if (row.permission === 'delete') existing.can_delete = true
    map.set(key, existing)
  }
  return Array.from(map.values())
}

export async function createPermission(permission: { user_id: string; credential_id: string; can_view: boolean; can_edit: boolean; can_delete: boolean; }) {
  const supabase = await createServerClient()

  // Fetch tenant_id to satisfy not-null constraint
  const { data: cred } = await supabase
    .from('credentials')
    .select('project_id')
    .eq('id', permission.credential_id)
    .single()
  if (!cred) throw new Error('Credential not found')

  const { data: proj } = await supabase
    .from('projects')
    .select('tenant_id')
    .eq('id', cred.project_id)
    .single()
  if (!proj) throw new Error('Project not found')

  const tenant_id = proj.tenant_id

  const rows = [] as Array<{ credential_id: string; user_id: string; permission: 'view' | 'edit' | 'delete'; tenant_id: string }>
  if (permission.can_view) rows.push({ credential_id: permission.credential_id, user_id: permission.user_id, permission: 'view', tenant_id })
  if (permission.can_edit) rows.push({ credential_id: permission.credential_id, user_id: permission.user_id, permission: 'edit', tenant_id })
  if (permission.can_delete) rows.push({ credential_id: permission.credential_id, user_id: permission.user_id, permission: 'delete', tenant_id })

  if (rows.length > 0) {
    const { error: insertError } = await supabase
      .from('credential_permissions')
      .insert(rows)
    if (insertError) {
      throw new Error(insertError.message)
    }
  }

  revalidatePath(`/dashboard/credentials/${permission.credential_id}`)
  return {
    id: `${permission.credential_id}:${permission.user_id}`,
    user_id: permission.user_id,
    credential_id: permission.credential_id,
    can_view: permission.can_view,
    can_edit: permission.can_edit,
    can_delete: permission.can_delete,
  } as AggregatedPermission
}

export async function updatePermission(id: string, updates: { can_view: boolean; can_edit: boolean; can_delete: boolean }) {
  const supabase = await createServerClient()
  // Parse synthetic id
  const [credential_id, user_id] = id.split(':')
  if (!credential_id || !user_id) {
    throw new Error('Invalid permission identifier')
  }

  // Fetch tenant_id to satisfy not-null constraint
  const { data: cred } = await supabase
    .from('credentials')
    .select('project_id')
    .eq('id', credential_id)
    .single()
  if (!cred) throw new Error('Credential not found')

  const { data: proj } = await supabase
    .from('projects')
    .select('tenant_id')
    .eq('id', cred.project_id)
    .single()
  if (!proj) throw new Error('Project not found')

  const tenant_id = proj.tenant_id

  const { error: delError } = await supabase
    .from('credential_permissions')
    .delete()
    .eq('credential_id', credential_id)
    .eq('user_id', user_id)
  if (delError) {
    throw new Error(delError.message)
  }

  const rows = [] as Array<{ credential_id: string; user_id: string; permission: 'view' | 'edit' | 'delete'; tenant_id: string }>
  if (updates.can_view) rows.push({ credential_id, user_id, permission: 'view', tenant_id })
  if (updates.can_edit) rows.push({ credential_id, user_id, permission: 'edit', tenant_id })
  if (updates.can_delete) rows.push({ credential_id, user_id, permission: 'delete', tenant_id })

  if (rows.length > 0) {
    const { error: insertError } = await supabase
      .from('credential_permissions')
      .insert(rows)
    if (insertError) {
      throw new Error(insertError.message)
    }
  }

  revalidatePath(`/dashboard/credentials/${credential_id}`)
  return {
    id,
    user_id,
    credential_id,
    ...updates,
  } as AggregatedPermission
}

export async function deletePermission(id: string, credentialId: string) {
  const supabase = await createServerClient()
  const [credId, userId] = id.split(':')
  const targetCredentialId = credentialId || credId
  const targetUserId = userId
  const { error } = await supabase
    .from('credential_permissions')
    .delete()
    .eq('credential_id', targetCredentialId)
    .eq('user_id', targetUserId)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/credentials/${credentialId}`)
}
