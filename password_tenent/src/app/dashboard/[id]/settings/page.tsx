"use client";
  import { useState, useEffect, useCallback, JSX } from "react";
  import { supabase } from "@/lib/supabase";
  import { Button } from "@/components/ui/button";
  import InviteUserModal from "@/components/InviteUserModal";
  import { useParams, useRouter } from "next/navigation";
  import Link from "next/link";

interface TenantUser {
  user_id: string | null;
  role: string;
  email: string;
  status?: string;
  permission?: string;
  projects?: string; // comma-separated project names
}

export default function SettingsPage() {
  const { id } = useParams(); // tenantId from URL
  const router = useRouter();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);

  const loadTenantAndUsers = useCallback(async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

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

      // Fetch all members of this tenant (including email and status) via RLS-enabled client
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
        .filter((m) => m.email) // remove rows without email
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
    }, [id, router]);

  useEffect(() => {
    if (id) void loadTenantAndUsers();
  }, [id, loadTenantAndUsers]);


  // Realtime: refresh when tenant_members for this tenant change (e.g., invite accepted -> status/user_id updates)
  useEffect(() => {
    if (!id) return;
    
    const channel = supabase
      .channel(`tenant-members-${id}`)
      .on(
        'postgres_changes',
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'tenant_members', 
          filter: `tenant_id=eq.${id}` 
        },
        (payload) => {
          console.log('Real-time UPDATE received:', payload);
          // Reload data immediately when we detect an update
          void loadTenantAndUsers();
        }
      )
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'tenant_members', 
          filter: `tenant_id=eq.${id}` 
        },
        (payload) => {
          console.log('Real-time INSERT received:', payload);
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
          console.log('Real-time project permissions change:', payload);
          // Reload data when project permissions change to update user's project list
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
          console.log('Real-time credential permissions change:', payload);
          // Reload data when credential permissions change
          void loadTenantAndUsers();
        }
      )
      .subscribe((status) => {
        console.log('Subscription status:', status);
        if (status === 'SUBSCRIBED') {
          console.log('Successfully subscribed to tenant_members, project_permissions, and credential_permissions changes');
        } else if (status === 'CHANNEL_ERROR') {
          console.error('Channel subscription error');
        }
      });

    // Fallback: Poll for updates every 10 seconds
    const pollInterval = setInterval(() => {
      void loadTenantAndUsers();
    }, 10000);

    return () => {
      try {
        supabase.removeChannel(channel);
        clearInterval(pollInterval);
      } catch (error) {
        console.error('Error cleaning up:', error);
      }
    };
  }, [id, loadTenantAndUsers]);


  async function handleDeleteUser(userId: string) {
    if (!id) return;
    if (!confirm("Remove this user from the tenant? Their project and credential access will also be revoked.")) {
      return;
    }
    try {
      setDeletingId(userId);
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

      // Update UI
      setUsers((prev) => prev.filter((u) => u.user_id !== userId));
    } catch (error) {
      console.error("Failed to remove user:", error);
      alert(error instanceof Error ? error.message : "Failed to remove user");
    } finally {
      setDeletingId(null);
    }
  }

  const handleRemovePending = useCallback(async (email: string) => {
    if (!id) return;
    if (!confirm("Cancel this pending invite?")) return;
    try {
      const deletingKey = `pending:${email}`;
      setDeletingId(deletingKey);
      const { error } = await supabase
        .from("tenant_members")
        .delete()
        .eq("tenant_id", id)
        .eq("email", email)
        .is("user_id", null);
      if (error) throw error;
      setUsers((prev) => prev.filter((u) => u.email !== email));
    } catch (error) {
      console.error("Failed to remove pending invite:", error);
      alert(error instanceof Error ? error.message : "Failed to remove pending invite");
    } finally {
      setDeletingId(null);
    }
  }, [id]);

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      <div className="flex gap-4 mb-6">
        <Button onClick={() => setIsModalOpen(true)}>Invite User</Button>
        <Link href={`/dashboard/${id}/settings/assign`}>
          <Button variant="secondary">Assign Tenant</Button>
        </Link>
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto">
        <table className="w-full border border-gray-200 rounded">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 border">Email</th>
              <th className="p-2 border">Role</th>
              <th className="p-2 border">Status</th>
              <th className="p-2 border">Permission</th>
              <th className="p-2 border">Projects</th>
              <th className="p-2 border text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={`${u.user_id ?? 'pending'}:${u.email}:${u.role || ''}`}>
                <td className="p-2 border">{u.email}</td>
                <td className="p-2 border capitalize">{u.role}</td>
                <td className="p-2 border">
                  <span className={`capitalize px-2 py-1 rounded text-xs font-medium ${
                    (u.status || '').toLowerCase() === 'active' 
                      ? 'bg-green-100 text-green-800' 
                      : (u.status || '').toLowerCase() === 'pending'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {u.status || "Unknown"}
                  </span>
                </td>
                <td className="p-2 border capitalize">{u.permission || "—"}</td>
                <td className="p-2 border">{u.projects || "—"}</td>
                <td className="p-2 border text-right">
                  {(() => {
                    const isSelf = currentUserId !== null && currentUserId === u.user_id;
                    const targetRole = (u.role || "").toLowerCase();
                    const hasUserId = typeof u.user_id === 'string';
                    const isPending = (u.status || '').toLowerCase() === 'pending';
                    const actions: JSX.Element[] = [];
                    // Remove button rules:
                    // - Allow removing 'user' (if not self)
                    // - Allow removing 'admin' if current viewer is admin or super admin (admin can remove admin they invited)
                    if (hasUserId && !isSelf && (targetRole === 'user' || (targetRole === 'admin' && (isSuperAdmin || (!isSuperAdmin && targetRole === 'admin'))))) {
                      const uid = u.user_id as string;
                      actions.push(
                        <Button
                          key="remove"
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteUser(uid)}
                          disabled={deletingId === uid}
                          className="ml-2"
                        >
                          {deletingId === uid ? 'Removing...' : 'Remove'}
                        </Button>
                      );
                    }
                    // Allow removing pending invites (both admin and user, no user_id yet)
                    if (!hasUserId && isPending) {
                      const deletingKey = `pending:${u.email}`;
                      actions.push(
                        <Button
                          key="remove-pending"
                          variant="destructive"
                          size="sm"
                          onClick={() => handleRemovePending(u.email)}
                          disabled={deletingId === deletingKey}
                          className="ml-2"
                        >
                          {deletingId === deletingKey ? 'Removing...' : 'Remove'}
                        </Button>
                      );
                    }
                    if (actions.length === 0) return null;
                    return <div className="flex justify-end gap-2">{actions}</div>;
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite User Modal  */}
      <InviteUserModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tenantId={id as string}
        onSuccess={() => void loadTenantAndUsers()}
      />
    </div>
  );

}
