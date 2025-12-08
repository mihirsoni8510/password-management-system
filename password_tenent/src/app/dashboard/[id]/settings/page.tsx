"use client";
import { useState, useEffect, useCallback, useMemo, memo, JSX } from "react";
import { supabase } from "@/lib/supabase";
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { Button } from "@/components/ui/button";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { useSession } from '@/components/providers/session-provider';

interface TenantUser {
  user_id: string | null;
  role: string;
  email: string;
  status?: string;
  permission?: string;
  projects?: string;
}

interface UserRowProps {
  user: TenantUser;
  currentUserId: string | null;
  isSuperAdmin: boolean;
  deletingId: string | null;
  onDeleteUser: (userId: string) => void;
  onRemovePending: (email: string) => void;
}

// Memoized UserRow component to prevent unnecessary re-renders
const UserRow = memo(({ user, currentUserId, isSuperAdmin, deletingId, onDeleteUser, onRemovePending }: UserRowProps) => {
  const isSelf = currentUserId !== null && currentUserId === user.user_id;
  const targetRole = (user.role || "").toLowerCase();
  const hasUserId = typeof user.user_id === 'string';
  const isPending = (user.status || '').toLowerCase() === 'pending';

  return (
    <tr key={`${user.user_id ?? 'pending'}:${user.email}:${user.role || ''}`}>
      <td className="p-2 border text-left">{user.email}</td>
      <td className="p-2 border text-center capitalize">{user.role}</td>
      <td className="p-2 border text-center">
        <span className={`capitalize px-2 py-1 rounded text-xs font-medium inline-block ${(user.status || '').toLowerCase() === 'active'
          ? 'bg-green-100 text-green-800'
          : (user.status || '').toLowerCase() === 'pending'
            ? 'bg-yellow-100 text-yellow-800'
            : 'bg-gray-100 text-gray-800'
          }`}>
          {user.status || "Unknown"}
        </span>
      </td>
      <td className="p-2 border text-center capitalize">{user.permission || "—"}</td>
      <td className="p-2 border text-center">{user.projects || "—"}</td>
      <td className="p-2 border text-center">
        {(() => {
          const actions: JSX.Element[] = [];
          if (hasUserId && !isSelf && (targetRole === 'user' || (targetRole === 'admin' && (isSuperAdmin || (!isSuperAdmin && targetRole === 'admin'))))) {
            const uid = user.user_id as string;
            actions.push(
              <Button
                key="remove"
                variant="destructive"
                size="sm"
                onClick={() => onDeleteUser(uid)}
                disabled={deletingId === uid}
                className="mx-1"
              >
                {deletingId === uid ? 'Removing...' : 'Remove'}
              </Button>
            );
          }
          // Allow removing pending invites (both admin and user, no user_id yet)
          if (!hasUserId && isPending) {
            const deletingKey = `pending:${user.email}`;
            actions.push(
              <Button
                key="remove-pending"
                variant="destructive"
                size="sm"
                onClick={() => onRemovePending(user.email)}
                disabled={deletingId === deletingKey}
                className="mx-1"
              >
                {deletingId === deletingKey ? 'Removing...' : 'Remove'}
              </Button>
            );
          }
          if (actions.length === 0) return null;
          return <div className="flex justify-center gap-2">{actions}</div>;
        })()}
      </td>
    </tr>
  );
});

UserRow.displayName = 'UserRow';

export default function SettingsPage() {
  const { id } = useParams(); // tenantId from URL
  const router = useRouter();
  const { user, loading: sessionLoading, isLoggingOut } = useSession();

  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);

  // Memoized data loading function with optimized queries
  const loadTenantAndUsers = useCallback(async () => {
    if (!id || !user) return;
    setCurrentUserId(user.id);

    // Check membership of this tenant
    const { data: membership, error: memberError } = await supabase
      .from("tenant_members")
      .select("role")
      .eq("tenant_id", id)
      .eq("user_id", user.id);

    // Determine if viewer is super admin (local flag for consistent logic below)
    let viewerIsSuperAdmin = false;

    if (memberError || !membership || membership.length === 0) {
      // Check if user has super_admin role in any tenant
      const { data: superAdminMembership, error: superAdminError } =
        await supabase
          .from("tenant_members")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "super_admin");

      if (superAdminError || !superAdminMembership || superAdminMembership.length === 0) {
        router.push("/dashboard");
        return;
      }
      viewerIsSuperAdmin = true;
      setIsSuperAdmin(true);
    }
    if (membership && membership.length > 0) {
      if ((membership[0].role || '').toLowerCase() === 'super_admin') {
        viewerIsSuperAdmin = true;
        setIsSuperAdmin(true);
      } else {
        viewerIsSuperAdmin = false;
        setIsSuperAdmin(false);
      }
    }


    const { data: members, error: membersError } = await supabase
      .from("tenant_members")
      .select("user_id, role, email, status")
      .eq("tenant_id", id);

    if (membersError || !members) {
      console.error(membersError);
      setLoading(false);
      return;
    }

    // Fetch permissions for these users
    const memberIds = members.map((m) => m.user_id);
    const { data: permissions } = await supabase
      .from("credential_permissions")
      .select("user_id, permission")
      .in("user_id", memberIds);

    // Fetch projects in this tenant and project-level permissions (access)
    type ProjectRow = { id: string; name: string };
    type ProjectPermRow = { user_id: string; project_id: string };

    const { data: tenantProjects } = await supabase
      .from("projects")
      .select("id, name")
      .eq("tenant_id", id);

    const projectIdList = (tenantProjects as ProjectRow[] | null || []).map((p) => p.id);
    const projectAccessByUser = new Map<string, string[]>();
    if (projectIdList.length > 0) {
      const { data: projPerms } = await supabase
        .from("project_permissions")
        .select("user_id, project_id")
        .in("project_id", projectIdList);

      const nameById = new Map<string, string>((tenantProjects as ProjectRow[] | null || []).map((p) => [p.id, p.name]));
      for (const row of (projPerms as ProjectPermRow[] | null || [])) {
        const arr = projectAccessByUser.get(row.user_id) || [];
        const name = nameById.get(row.project_id);
        if (name && !arr.includes(name)) arr.push(name);
        projectAccessByUser.set(row.user_id, arr);
      }
    }

    // Map users + permissions
    const mapped = members
      .filter((m) => m.email)
      .map((m) => {
        const userPerms =
          permissions?.filter((p) => p.user_id === m.user_id) || [];
        const perms = userPerms.map((p) => p.permission);

        if (m.role.toLowerCase() === "admin" && perms.length === 0) {
          perms.push("manage");
        }

        return {
          user_id: m.user_id,
          role: m.role,
          status: (m as { status?: string }).status,
          permission: perms.join(", "),
          email: m.email,
          projects: (projectAccessByUser.get(m.user_id) || []).join(", "),
        };
      });

    setUsers(mapped);
    setLoading(false);
  }, [id, router, user]);

  useEffect(() => {
    if (id && !sessionLoading && user) void loadTenantAndUsers();
  }, [id, loadTenantAndUsers, sessionLoading, user]);


  useEffect(() => {
    if (!id || sessionLoading || !user) return;

    const channel = supabase
      .channel(`tenant-members-${id}`)
      .on(
        'postgres_changes' as const,
        {
          event: 'INSERT',
          schema: 'public',
          table: 'tenant_members',
          filter: `tenant_id=eq.${id}`
        } as const,
        (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
          setTimeout(() => void loadTenantAndUsers(), 500);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tenant_members',
          filter: `tenant_id=eq.${id}`
        },
        (payload) => {

          setTimeout(() => void loadTenantAndUsers(), 500);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'tenant_members',
          filter: `tenant_id=eq.${id}`
        },
        (payload) => {
          void loadTenantAndUsers();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_permissions'
        },
        (payload) => {
          void loadTenantAndUsers();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'credential_permissions'
        },
        (payload) => {
          void loadTenantAndUsers();
        }
      )
      .subscribe((status, err) => {
        if (err) {
          console.error('Real-time subscription error:', err);
        }
        if (status === 'CHANNEL_ERROR') {
          // Force a manual refresh if real-time fails
          setTimeout(() => void loadTenantAndUsers(), 1000);
        }
      });

    // Minimal polling interval for better performance
    const pollInterval = setInterval(() => {
      void loadTenantAndUsers();
    }, 15000); // Changed from 5s to 1 minute

    return () => {
      try {
        supabase.removeChannel(channel);
        clearInterval(pollInterval);
      } catch (error) {
        console.error('Error cleaning up real-time subscriptions:', error);
      }
    };
  }, [id, loadTenantAndUsers, sessionLoading, user]);


  async function handleDeleteUser(userId: string) {
    if (!id) return;

    // Use toast confirmation instead of window.confirm
    toast(`Remove this user from the tenant? Their project and credential access will also be revoked.`, {
      description: '',
      action: {
        label: 'OK',
        onClick: async () => {
          const originalUsers = [...users];
          try {
            setDeletingId(userId);
            setUsers((prev) => prev.filter((u) => u.user_id !== userId));
            // 1) Remove tenant membership
            const { error: tmErr } = await supabase
              .from("tenant_members")
              .delete()
              .eq("tenant_id", id)
              .eq("user_id", userId);
            if (tmErr) throw tmErr;
            // 2) Revoke project permissions for projects in this tenant
            const { data: tenantProjects, error: projErr } = await supabase
              .from("projects")
              .select("id")
              .eq("tenant_id", id);
            if (projErr) throw projErr;
            const projectIds = (tenantProjects || []).map((p: { id: string }) => p.id);
            if (projectIds.length > 0) {
              const { error: ppErr } = await supabase
                .from("project_permissions")
                .delete()
                .in("project_id", projectIds)
                .eq("user_id", userId);
              if (ppErr) throw ppErr;
              // 3) Revoke credential permissions for credentials under those projects
              const { data: creds, error: credErr } = await supabase
                .from("credentials")
                .select("id")
                .in("project_id", projectIds);
              if (credErr) throw credErr;
              const credIds = (creds || []).map((c: { id: string }) => c.id);
              if (credIds.length > 0) {
                const { error: cpErr } = await supabase
                  .from("credential_permissions")
                  .delete()
                  .in("credential_id", credIds)
                  .eq("user_id", userId);
                if (cpErr) throw cpErr;
              }
            }
            // Success - single refresh to ensure consistency
            setTimeout(() => {
              void loadTenantAndUsers();
            }, 500);
          } catch (error) {
            console.error("Failed to remove user:", error);
            // Rollback optimistic update on error
            setUsers(originalUsers);
            toast.error(error instanceof Error ? error.message : "Failed to remove user");
          } finally {
            setDeletingId(null);
          }
        },
      },
      cancel: {
        label: 'Cancel',
        onClick: () => toast.dismiss(),
      },
    });
  }

  const handleRemovePending = useCallback(async (email: string) => {
    if (!id) return;
    if (!confirm("Cancel this pending invite?")) return;

    // Store original users for rollback
    const originalUsers = [...users];

    try {
      const deletingKey = `pending:${email}`;
      setDeletingId(deletingKey);

      // Optimistic update: immediately remove pending user from UI
      setUsers((prev) => prev.filter((u) => u.email !== email));

      const { error } = await supabase
        .from("tenant_members")
        .delete()
        .eq("tenant_id", id)
        .eq("email", email)
        .is("user_id", null);
      if (error) throw error;

      // Success - single refresh to ensure consistency
      setTimeout(() => {
        void loadTenantAndUsers();
      }, 500);
    } catch (error) {
      console.error("Failed to remove pending invite:", error);
      // Rollback optimistic update on error
      setUsers(originalUsers);
      toast.error(error instanceof Error ? error.message : "Failed to remove pending invite");
    } finally {
      setDeletingId(null);
    }
  }, [id, users]);

  // Memoized computed values
  const hasUsers = useMemo(() => users.length > 0, [users.length]);
  const usersCount = useMemo(() => users.length, [users.length]);

  // Memoized loading state component
  const LoadingState = useMemo(() => (
    <div className="p-6">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48 mb-4"></div>
        <div className="h-10 bg-gray-200 rounded w-64 mb-6"></div>
        <div className="h-6 bg-gray-200 rounded w-32 mb-4"></div>
        <div className="border border-gray-200 rounded">
          <div className="bg-gray-100 p-4 border-b">
            <div className="flex gap-4">
              {['Email', 'Role', 'Status', 'Permission', 'Projects', 'Actions'].map((header, i) => (
                <div key={i} className="h-4 bg-gray-200 rounded flex-1"></div>
              ))}
            </div>
          </div>
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-4 border-b">
              <div className="flex gap-4">
                {[...Array(6)].map((_, j) => (
                  <div key={j} className="h-4 bg-gray-200 rounded flex-1"></div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  ), []);

  if (loading || sessionLoading || isLoggingOut) {
    return isLoggingOut ? (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <div className="text-sm text-muted-foreground">Signing out...</div>
        </div>
      </div>
    ) : LoadingState;
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      <div className="flex gap-4 mb-6 font-semibold">
        <Link 
          href={`/dashboard/${id}/settings/assign`}
          prefetch={true}
          className="text-black no-underline hover:opacity-90 transition-opacity inline-block"
          passHref
        >
          <Button 
            // variant="secondary"
            asChild
          >
            <span className="text-black !text-black">Assign User to Tenant</span>
          </Button>
        </Link>
      </div>

      {/* Users Table */}
      <h2 className="text-Lg font-semibold mb-4">User Table</h2>
      <div className="overflow-x-auto">
        <table className="w-full border border-gray-200 rounded">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 border">Email</th>
              <th className="p-2 border">Role</th>
              <th className="p-2 border">Status</th>
              <th className="p-2 border">Permission</th>
              <th className="p-2 border">Projects</th>
              <th className="p-2 border">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <UserRow
                key={`${u.user_id ?? 'pending'}:${u.email}:${u.role || ''}`}
                user={u}
                currentUserId={currentUserId}
                isSuperAdmin={isSuperAdmin}
                deletingId={deletingId}
                onDeleteUser={handleDeleteUser}
                onRemovePending={handleRemovePending}
              />
            ))}
          </tbody>
        </table>
      </div>

    </div>
  );

}