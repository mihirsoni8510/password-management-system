import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  inviteUser, 
  getInvitations, 
  deleteInvitation,
  getCurrentUser,
  updateUserProfile
} from '@/actions/users'

export function useCurrentUser() {
  return useQuery({
    queryKey: ['currentUser'],
    queryFn: getCurrentUser,
  })
}

export function useInvitations(tenantId: string) {
  return useQuery({
    queryKey: ['tenants', tenantId, 'invitations'],
    queryFn: () => getInvitations(tenantId),
    enabled: !!tenantId,
  })
}

export function useInviteUser() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: inviteUser,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ 
        queryKey: ['tenants', data.tenant_id, 'invitations'] 
      })
    },
  })
}

export function useDeleteInvitation() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: ({ id, tenantId }: { id: string; tenantId: string }) => 
      deleteInvitation(id, tenantId),
    onSuccess: (_, { tenantId }) => {
      queryClient.invalidateQueries({ 
        queryKey: ['tenants', tenantId, 'invitations'] 
      })
    },
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: ({ userId, ...updates }: { userId: string } & Parameters<typeof updateUserProfile>[1]) => 
      updateUserProfile(userId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] })
    },
  })
}
