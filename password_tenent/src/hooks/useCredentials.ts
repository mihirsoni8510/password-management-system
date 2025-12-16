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
  const queryClient = useQueryClient();

  const { data: credentials = [], isLoading, error, refetch } = useQuery<Credential[], Error>({
    queryKey: ['projects', projectId, 'credentials'],
    queryFn: () => getCredentials(projectId) as Promise<Credential[]>,
    enabled: !!projectId,
  });

  useEffect(() => {
    if (!projectId) return;

    // Subscribe to credentials changes
    const credentialsChannel = supabase
      .channel(`credentials_changes_${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'credentials',
        },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'credentials'] });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'credentials',
        },
        (payload) => {
          const updatedId = payload.old?.id;
          const cached = queryClient.getQueryData<Credential[]>(['projects', projectId, 'credentials']);

          if (!cached || cached.some(c => c.id === updatedId)) {
            queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'credentials'] });
          }
        }
      )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'credentials',
      },
      (payload) => {
        const deletedId = payload.old?.id;
        const cached = queryClient.getQueryData<Credential[]>(['projects', projectId, 'credentials']);

        if (!cached || cached.some(c => c.id === deletedId)) {
          queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'credentials'] });
        }
      }
    )
    .subscribe((status) => {
      // console.log("Credentials subscription status:", status);
    });

  // Subscribe to permissions changes - use project-based filter instead of credential-based
  const permissionsChannel = supabase
    .channel(`permissions_changes_${projectId}`)
    .on('postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'credential_permissions'
      },
      (payload) => {
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'credentials'] });
      }
    )
    .subscribe((status) => {

    });

  return () => {
    supabase.removeChannel(credentialsChannel);
    supabase.removeChannel(permissionsChannel);
  };
}, [projectId, queryClient]);

return { data: credentials, isLoading, error, refetch };
}

export function useCredential(credentialId: string) {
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
      queryClient.setQueryData(
        ['projects', data.project_id, 'credentials'],
        (old: Credential[] | undefined) => {
          if (!old) return [data]
          // Prepend the new credential since the list is likely sorted by created_at DESC
          return [data, ...old]
        }
      )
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
      queryClient.setQueryData(['credentials', data.id], data)
      queryClient.setQueryData(
        ['projects', data.project_id, 'credentials'],
        (old: Credential[] | undefined) => {
          if (!old) return [data]
          return old.map(cred => cred.id === data.id ? data : cred)
        }
      )

      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ['credentials', data.id] })
      queryClient.invalidateQueries({
        queryKey: ['projects', data.project_id, 'credentials']
      })
    },
  })
}

export function useDeleteCredential() {
  const queryClient = useQueryClient()

  return useMutation<
    void,
    Error,
    { id: string; projectId: string },
    { previousCredentials: unknown; projectId: string }
  >({
    mutationFn: ({ id, projectId }) => deleteCredential(id, projectId) as Promise<void>,
    onMutate: async ({ id, projectId }) => {
      await queryClient.cancelQueries({
        queryKey: ['projects', projectId, 'credentials']
      })

      const previousCredentials = queryClient.getQueryData(['projects', projectId, 'credentials'])

      queryClient.setQueryData(
        ['projects', projectId, 'credentials'],
        (old: Credential[] | undefined) => {
          if (!old) return []
          return old.filter((credential) => credential.id !== id)
        }
      )

      return { previousCredentials, projectId }
    },
    onError: (err, { projectId }, context) => {
      if (context?.previousCredentials) {
        queryClient.setQueryData(
          ['projects', projectId, 'credentials'],
          context.previousCredentials
        )
      }
    },
    onSettled: (_, __, { projectId }) => {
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
      queryClient.invalidateQueries({
        queryKey: ['tenants']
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
      queryClient.invalidateQueries({
        queryKey: ['tenants']
      })
    },
  })
}
