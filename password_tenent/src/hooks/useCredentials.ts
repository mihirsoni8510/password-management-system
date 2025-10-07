import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  getCredentials, 
  createCredential, 
  updateCredential, 
  deleteCredential, 
  getCredential,
  createPermission,
  updatePermission,
  deletePermission
} from '@/actions/credentials'
import { supabase } from '@/lib/supabase'
import type { Credential } from '@/types/types'

export function useCredentials(projectId: string) {
  return useQuery<Credential[], Error>({
    queryKey: ['projects', projectId, 'credentials'],
    queryFn: () => getCredentials(projectId) as Promise<Credential[]>,
    enabled: !!projectId,
  })
}

export function useCredential(credentialId: string) {
  const queryClient = useQueryClient();

  // Set up real-time subscription for credential permissions
  useEffect(() => {
    if (!credentialId) return;

    const channel = supabase
      .channel(`credential-permissions-${credentialId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'credential_permissions',
          filter: `credential_id=eq.${credentialId}`
        },
        (payload) => {
          console.log('Real-time credential permissions update:', payload);
          // Invalidate and refetch the credential data
          queryClient.invalidateQueries({
            queryKey: ['credentials', credentialId],
          });
        }
      )
      .subscribe((status) => {
        console.log('Credential permissions subscription status:', status);
      });

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (error) {
        console.error('Error removing credential permissions channel:', error);
      }
    };
  }, [credentialId, queryClient]);

  return useQuery<Credential, Error>({
    queryKey: ['credentials', credentialId],
    queryFn: () => getCredential(credentialId) as Promise<Credential>,
    enabled: !!credentialId,
  })
}

export function useCreateCredential() {
  const queryClient = useQueryClient()
  
  return useMutation<Credential, Error, Omit<Credential, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>({
    mutationFn: (data) => createCredential(data) as Promise<Credential>,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ 
        queryKey: ['projects', data.project_id, 'credentials'] 
      })
    },
  })
}

export function useUpdateCredential() {
  const queryClient = useQueryClient()
  
  return useMutation<Credential, Error, { id: string } & Parameters<typeof updateCredential>[1]>({
    mutationFn: async ({ id, ...updates }) => {
      return updateCredential(id, updates) as Promise<Credential>
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['credentials', data.id] })
      queryClient.invalidateQueries({ 
        queryKey: ['projects', data.project_id, 'credentials'] 
      })
    },
  })
}

export function useDeleteCredential() {
  const queryClient = useQueryClient()
  
  return useMutation<void, Error, { id: string; projectId: string }>({
    mutationFn: ({ id, projectId }) => deleteCredential(id, projectId) as Promise<void>,
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ 
        queryKey: ['projects', projectId, 'credentials'] 
      })
    },
  })
}

export function useCreatePermission() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createPermission,
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({ 
        queryKey: ['credentials', data.credential_id] 
      })
      
      // Also invalidate tenant queries to update user lists
      queryClient.invalidateQueries({
        queryKey: ['tenants']
      })
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ['credentials', data.credential_id]
      })
    },
  })
}

export function useUpdatePermission() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: ({ id, ...updates }: { id: string } & Parameters<typeof updatePermission>[1]) => 
      updatePermission(id, updates),
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({ 
        queryKey: ['credentials', data.credential_id] 
      })
      
      // Also invalidate tenant queries to update user lists
      queryClient.invalidateQueries({
        queryKey: ['tenants']
      })
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ['credentials', data.credential_id]
      })
    },
  })
}

export function useDeletePermission() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: ({ id, credentialId }: { id: string; credentialId: string }) => 
      deletePermission(id, credentialId),
    onSuccess: (_, { credentialId }) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({ 
        queryKey: ['credentials', credentialId] 
      })
      
      // Also invalidate tenant queries to update user lists
      queryClient.invalidateQueries({
        queryKey: ['tenants']
      })
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ['credentials', credentialId]
      })
    },
  })
}
