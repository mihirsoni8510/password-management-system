import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getProjects, createProject, updateProject, deleteProject, getProject } from '@/actions/projects'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export function useProjects(tenantId: string) {
  const query = useQuery({
    queryKey: ['tenants', tenantId, 'projects'],
    queryFn: () => getProjects(tenantId),
    enabled: !!tenantId,
  })

  const queryClient = useQueryClient()

  useEffect(() => {
    if (!tenantId) return

    const channel = supabase
      .channel(`projects-realtime-${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'projects',
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['tenants', tenantId, 'projects'] })
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'projects',
        },
        (payload) => {

          const updatedId = payload.old?.id
          const cached = queryClient.getQueryData<Array<{ id: string }>>(['tenants', tenantId, 'projects'])

          if (!cached || cached.some(p => p.id === updatedId)) {
            queryClient.invalidateQueries({ queryKey: ['tenants', tenantId, 'projects'] })
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'projects',
        },
        (payload) => {
          const deletedId = payload.old?.id
          const cached = queryClient.getQueryData<Array<{ id: string }>>(['tenants', tenantId, 'projects'])

          if (!cached || cached.some(p => p.id === deletedId)) {
            queryClient.invalidateQueries({ queryKey: ['tenants', tenantId, 'projects'] })
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [tenantId, queryClient])

  return query
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: ['projects', projectId],
    queryFn: () => getProject(projectId),
    enabled: !!projectId,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createProject,
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ['tenants', data.tenant_id, 'projects']
      })
    },
  })
}

export function useUpdateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...updates }: { id: string } & Parameters<typeof updateProject>[1]) =>
      updateProject(id, updates),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects', data.id] })
      queryClient.invalidateQueries({
        queryKey: ['tenants', data.tenant_id, 'projects']
      })
    },
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, tenantId }: { id: string; tenantId: string }) =>
      deleteProject(id, tenantId),
    onSuccess: (_, { tenantId }) => {
      queryClient.invalidateQueries({
        queryKey: ['tenants', tenantId, 'projects']
      })
    },
  })
}
