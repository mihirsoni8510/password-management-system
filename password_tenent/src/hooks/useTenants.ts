import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getTenants, createTenant, updateTenant, deleteTenant, getTenant, getTenantUsers, getMyTenants, getAuthUsers, deleteAuthUser } from '@/actions/tenants'
import { useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

export function useTenants() {
  const query = useQuery({
    queryKey: ['tenants'],
    queryFn: getTenants,
  })

  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel('realtime-tenants')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tenants' },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: ['tenants'] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [queryClient])

  return query
}

export function useTenant(id: string) {
  const query = useQuery({
    queryKey: ['tenants', id],
    queryFn: () => getTenant(id),
    enabled: !!id,
  })

  const queryClient = useQueryClient()

  useEffect(() => {
    if (!id) return
    const channel = supabase
      .channel(`realtime-tenant-${id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tenants', filter: `id=eq.${id}` },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: ['tenants', id] })
          queryClient.invalidateQueries({ queryKey: ['tenants'] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [id, queryClient])

  return query
}

export function useTenantUsers(tenantId: string) {
  const query = useQuery({
    queryKey: ['tenants', tenantId, 'users'],
    queryFn: () => getTenantUsers(tenantId),
    enabled: !!tenantId,
  })

  const queryClient = useQueryClient()

  useEffect(() => {
    if (!tenantId) return
    const channel = supabase
      .channel(`realtime-tenant-members-${tenantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tenant_members', filter: `tenant_id=eq.${tenantId}` },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: ['tenants', tenantId, 'users'] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [tenantId, queryClient])

  return query
}

export function useMyTenants(userId?: string) {
  const query = useQuery({
    queryKey: ['myTenants'],
    queryFn: getMyTenants,
  })

  const queryClient = useQueryClient()

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel(`realtime-my-tenants-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tenant_members',
          filter: `user_id=eq.${userId}`
        },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: ['myTenants'] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, queryClient])

  return query
}

export function useAuthUsers() {

  return useQuery({
    queryKey: ['authUsers'],
    queryFn: getAuthUsers,
    refetchInterval: 2500,
    refetchOnWindowFocus: true,
  })
}

export function useCreateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
  })
}

export function useUpdateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...updates }: { id: string } & Parameters<typeof updateTenant>[1]) =>
      updateTenant(id, updates),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      queryClient.invalidateQueries({ queryKey: ['tenants', data.id] })
    },
  })
}

export function useDeleteTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
  })
}

export function useDeleteAuthUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteAuthUser,
    onSuccess: (_, userId) => {
      queryClient.setQueryData(['authUsers'], (oldData: { id: string }[] | undefined) => {
        if (!oldData) return []
        return oldData.filter(user => user.id !== userId)
      })
      queryClient.invalidateQueries({ queryKey: ['authUsers'] })
    },
  })
}


