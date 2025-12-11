import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getTenants, createTenant, updateTenant, deleteTenant, getTenant, getTenantUsers, getMyTenants, getAuthUsers, deleteAuthUser } from '@/actions/tenants'
import { useEffect } from 'react'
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

export function useMyTenants() {
  return useQuery({
    queryKey: ['myTenants'],
    queryFn: getMyTenants,
  })
}

export function useAuthUsers() {
  const queryClient = useQueryClient();

  useEffect(() => {
    // Set up realtime subscription for auth users
    const channel = supabase
      .channel('realtime-auth-users')
      .on(
        'postgres_changes',
        { event: '*', schema: 'auth', table: 'users' },
        (_payload) => {
          // Invalidate the query when auth users change
          queryClient.invalidateQueries({ queryKey: ['authUsers'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ['authUsers'],
    queryFn: getAuthUsers,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    networkMode: 'offlineFirst', // Prevents duplicate requests in React Strict Mode
    // TanStack Query automatically deduplicates requests with the same queryKey
    // that are made within a short time window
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


