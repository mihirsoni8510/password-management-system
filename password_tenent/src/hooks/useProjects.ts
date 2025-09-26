import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getProjects, createProject, updateProject, deleteProject, getProject } from '@/actions/projects'

export function useProjects(tenantId: string) {
  return useQuery({
    queryKey: ['tenants', tenantId, 'projects'],
    queryFn: () => getProjects(tenantId),
    enabled: !!tenantId,
  })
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
