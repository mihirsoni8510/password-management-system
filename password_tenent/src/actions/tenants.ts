'use server'

import { createServerClient, createAdminClient } from '@/lib/supabase/server'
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
  const supabase = await createServerClient()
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
  const supabase = await createServerClient()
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
  const supabase = await createServerClient()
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
    .from('tenant_members')
    .select(`
      id,
      user_id,
      email,
      role,
      status,
      created_at
    `)
    .eq('tenant_id', tenantId)

  if (error) {
    throw new Error(error.message)
  }

  return data || []
}

// Global cache for getAuthUsers to prevent duplicate calls
let authUsersCache: { promise: Promise<any>; timestamp: number } | null = null;
const AUTH_USERS_CACHE_DURATION_MS = 200; // Keep cached promise for 200ms

export async function getAuthUsers() {
  const now = Date.now();

  // Check if we have a cached promise
  if (authUsersCache && (now - authUsersCache.timestamp) < AUTH_USERS_CACHE_DURATION_MS) {
    console.log('[getAuthUsers] Reusing cached promise');
    return authUsersCache.promise;
  }

  console.log('[getAuthUsers] Making new database request');

  // Create new promise and cache it
  const promise = (async () => {
    const supabase = await createServerClient({ useServiceRole: true })

    try {
      // Get current user to check their role
      const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser()
      if (userError || !currentUser) {
        throw new Error('Not authenticated')
      }

      // Check if current user is a super admin
      const { data: superAdminCheck } = await supabase
        .from('super_admins')
        .select('user_id')
        .eq('user_id', currentUser.id)
        .maybeSingle()

      const isCurrentUserSuperAdmin = !!superAdminCheck

      // Get current user's roles from tenant_members
      const { data: currentUserRoles } = await supabase
        .from('tenant_members')
        .select('role')
        .eq('user_id', currentUser.id)

      const roles = currentUserRoles?.map(r => r.role) || []
      const isCurrentUserAdmin = roles.includes('admin')

      // Regular users cannot access user list
      if (!isCurrentUserSuperAdmin && !isCurrentUserAdmin) {
        throw new Error('Access denied: Insufficient permissions')
      }

      // Get all auth users using admin API
      const { data: { users }, error } = await supabase.auth.admin.listUsers()

      if (error) {
        throw new Error(error.message)
      }

      // Get all user roles to filter based on current user's permissions
      const userIds = users.map(u => u.id)

      // Get super admins first
      const { data: superAdmins } = await supabase
        .from('super_admins')
        .select('user_id')
        .in('user_id', userIds)

      // Get tenant member roles
      const { data: allUserRoles } = await supabase
        .from('tenant_members')
        .select('user_id, role')
        .in('user_id', userIds)

      // Create a map of user roles (highest role per user)
      const userRoleMap = new Map<string, string>()

      // First, set super admin roles
      superAdmins?.forEach(sa => {
        userRoleMap.set(sa.user_id, 'super_admin')
      })

      // Then set other roles, but don't override super_admin
      allUserRoles?.forEach(ur => {
        const currentRole = userRoleMap.get(ur.user_id)
        if (!currentRole ||
          (ur.role === 'admin' && currentRole !== 'super_admin') ||
          (ur.role === 'user' && !['super_admin', 'admin'].includes(currentRole))) {
          userRoleMap.set(ur.user_id, ur.role)
        }
      })

      // Filter users based on current user's role
      const filteredUsers = users.filter(user => {
        const userRole = userRoleMap.get(user.id) || 'user'

        if (isCurrentUserSuperAdmin) {
          // Super admin can see all users
          return true
        } else if (isCurrentUserAdmin) {
          // Admin can see all users except super admins
          return userRole !== 'super_admin'
        }

        return false // This shouldn't happen due to earlier check
      })

      // Return formatted user data with roles
      return filteredUsers.map(user => ({
        id: user.id,
        email: user.email || '',
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at ?? null,
        email_confirmed_at: user.email_confirmed_at ?? null,
        role: userRoleMap.get(user.id) || 'user',
        status: user.user_metadata?.status || (user.email_confirmed_at ? 'active' : 'pending')
      }))
    } catch (error) {
      console.error('Error fetching auth users:', error)
      throw new Error('Failed to fetch users')
    }
  })();

  // Cache the promise
  authUsersCache = { promise, timestamp: now };

  // Clean up cache after completion
  promise.finally(() => {
    setTimeout(() => {
      if (authUsersCache && authUsersCache.timestamp === now) {
        authUsersCache = null;
      }
    }, AUTH_USERS_CACHE_DURATION_MS);
  });

  return promise;
}

export async function addUserToTenant(args: {
  userId: string
  tenantId: string
  role: 'admin' | 'user'
  email: string
}) {
  const supabase = await createServerClient()

  // Check if user is already a member of this tenant
  const { data: existingMember } = await supabase
    .from('tenant_members')
    .select('id')
    .eq('tenant_id', args.tenantId)
    .eq('user_id', args.userId)
    .single()

  if (existingMember) {
    throw new Error('User is already a member of this tenant')
  }

  // Add user to tenant
  const { data, error } = await supabase
    .from('tenant_members')
    .insert({
      tenant_id: args.tenantId,
      user_id: args.userId,
      email: args.email,
      role: args.role,
      status: 'active'
    })
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function deleteAuthUser(userId: string) {
  const supabase = createAdminClient()

  try {
    // First, delete all tenant memberships for this user
    const { error: memberError } = await supabase
      .from('tenant_members')
      .delete()
      .eq('user_id', userId)

    if (memberError) {
      console.error('Error deleting tenant memberships:', memberError)
      // Continue with user deletion even if this fails
    }

    // Delete all project permissions for this user
    const { error: projectPermError } = await supabase
      .from('project_permissions')
      .delete()
      .eq('user_id', userId)

    if (projectPermError) {
      console.error('Error deleting project permissions:', projectPermError)
      // Continue with user deletion even if this fails
    }

    // Delete all credential permissions for this user
    const { error: credPermError } = await supabase
      .from('credential_permissions')
      .delete()
      .eq('user_id', userId)

    if (credPermError) {
      console.error('Error deleting credential permissions:', credPermError)
      // Continue with user deletion even if this fails
    }

    // Finally, delete user from auth.users using admin API
    const { error } = await supabase.auth.admin.deleteUser(userId)

    if (error) {
      console.error('Supabase auth delete error:', error)
      throw new Error(`Failed to delete user: ${error.message}`)
    }

    // Revalidate relevant paths
    revalidatePath('/dashboard')
    revalidatePath('/superadmin')

    return { success: true }
  } catch (error) {
    console.error('Error deleting auth user:', error)
    if (error instanceof Error) {
      throw error
    }
    throw new Error('Failed to delete user')
  }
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