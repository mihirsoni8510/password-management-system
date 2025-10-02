import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getTenants, createTenant, updateTenant, deleteTenant, getTenant, getTenantUsers, getMyTenants } from '@/actions/tenants'

export function useTenants() {
  return useQuery({
    queryKey: ['tenants'],
    queryFn: getTenants,
  })
}

export function useTenant(id: string) {
  return useQuery({
    queryKey: ['tenants', id],
    queryFn: () => getTenant(id),
    enabled: !!id,
  })
}

export function useTenantUsers(tenantId: string) {
  return useQuery({
    queryKey: ['tenants', tenantId, 'users'],
    queryFn: () => getTenantUsers(tenantId),
    enabled: !!tenantId,
  })
}

export function useMyTenants() {
  return useQuery({
    queryKey: ['myTenants'],
    queryFn: getMyTenants,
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

