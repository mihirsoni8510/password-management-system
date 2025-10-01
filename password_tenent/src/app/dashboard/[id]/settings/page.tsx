"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import InviteUserModal from "@/components/InviteUserModal";
import { useParams, useRouter } from "next/navigation";

interface TenantUser {
  user_id: string;
  role: string;
  email: string;
  permission?: string;
  projects?: string; // comma-separated project names
}

export default function SettingsPage() {
  const { id } = useParams(); // tenantId from URL
  const router = useRouter();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTenantAndUsers() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      // Check membership of this tenant
      const { data: membership, error: memberError } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("tenant_id", id)
        .eq("user_id", user.id);

      if (memberError || !membership || membership.length === 0) {
        // Check if user has super_admin role in any tenant
        const { data: superAdminMembership, error: superAdminError } =
          await supabase
            .from("tenant_members")
            .select("role")
            .eq("user_id", user.id)
            .eq("role", "super_admin");

        if (
          superAdminError ||
          !superAdminMembership ||
          superAdminMembership.length === 0
        ) {
          router.push("/dashboard"); // no access if not super_admin
          return;
        }
      }

      // Fetch all members of this tenant (including email)
      const { data: members, error: membersError } = await supabase
        .from("tenant_members")
        .select("user_id, role, email")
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
            permission: perms.join(", "),
            email: m.email,
            projects: (projectAccessByUser.get(m.user_id) || []).join(", "),
          };
        });

      setUsers(mapped);
      setLoading(false);
    }

    if (id) loadTenantAndUsers();
  }, [id, router]);

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      <div className="flex gap-4 mb-6">
        <Button onClick={() => setIsModalOpen(true)}>Invite User</Button>
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto">
        <table className="w-full border border-gray-200 rounded">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 border">Email</th>
              <th className="p-2 border">Role</th>
              <th className="p-2 border">Permission</th>
              <th className="p-2 border">Projects</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id}>
                <td className="p-2 border">{u.email}</td>
                <td className="p-2 border capitalize">{u.role}</td>
                <td className="p-2 border capitalize">{u.permission || "—"}</td>
                <td className="p-2 border">{u.projects || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite User Modal */}
      <InviteUserModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tenantId={id as string}
      />
    </div>
  );
}
