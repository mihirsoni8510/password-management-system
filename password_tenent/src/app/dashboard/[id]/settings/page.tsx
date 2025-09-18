// "use client";
// import { useState, useEffect } from "react";
// import { supabase } from "@/lib/supabase";
// import { Button } from "@/components/ui/button";
// import InviteUserModal from "@/components/InviteUserModal";

// interface TenantUser {
//   user_id: string;
//   role: string;
//   email: string;
//   permission?: string;
// }

// export default function SettingsPage() {
//   const [isModalOpen, setIsModalOpen] = useState(false);
//   const [tenantId, setTenantId] = useState<string | null>(null);
//   const [users, setUsers] = useState<TenantUser[]>([]);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     async function loadTenantAndUsers() {
//       const {
//         data: { user },
//       } = await supabase.auth.getUser();
//       if (!user) {
//         setLoading(false);
//         return;
//       }
//       // get tenant membership
//       const { data: tenantMembers } = await supabase
//         .from("tenant_members")
//         .select("tenant_id, role, user_id")
//         .eq("user_id", user.id);

//       if (tenantMembers && tenantMembers.length > 0) {
//         const tId = tenantMembers[0].tenant_id;
//         setTenantId(tId);
//         // fetch all members of this tenant
//         const { data: members, error: memberError } = await supabase
//           .from("tenant_members")
//           .select("user_id, role")
//           .eq("tenant_id", tId);
//         if (memberError) {
//           console.error(memberError);
//         } else if (members) {
//           // fetch all users to map emails
//           const { data: allUsers } = await supabase.auth.admin.listUsers();
//           // fetch permissions for users
//           const memberIds = members.map((m) => m.user_id);
//           const { data: permissions } = await supabase
//             .from("credential_permissions")
//             .select("user_id, permission")
//             .in("user_id", memberIds);

//           const mapped = members.map((m) => {
//             const found = allUsers?.users.find((u) => u.id === m.user_id);
//             // Can be customized: select single permission, or join multiple if needed
//             const userPerms = permissions?.filter((p) => p.user_id === m.user_id) || [];
//             return {
//               user_id: m.user_id,
//               role: m.role,
//               // If multiple permissions per user, join by comma:
//               permission: userPerms.map((p) => p.permission).join(", "),
//               email: found?.email ?? "Unknown",
//             };
//           });
//           setUsers(mapped);
//         }
//       }
//       setLoading(false);
//     }
//     loadTenantAndUsers();
//   }, []);
//   if (loading) return <p className="p-6">Loading...</p>;
//   return (
//     <div className="p-6">
//       <h1 className="text-2xl font-bold mb-4">Settings</h1>
//       <div className="flex gap-4 mb-6">
//         <Button onClick={() => setIsModalOpen(true)}>Invite User</Button>
//       </div>
//       {/* Users Table */}
//       <div className="overflow-x-auto">
//         <table className="w-full border border-gray-200 rounded">
//           <thead className="bg-gray-100">
//             <tr>
//               <th className="p-2 border">Email</th>
//               <th className="p-2 border">Role</th>
//               <th className="p-2 border">Permission</th>
//             </tr>
//           </thead>
//           <tbody>
//             {users.map((u) => (
//               <tr key={u.user_id}>
//                 <td className="p-2 border">{u.email}</td>
//                 <td className="p-2 border capitalize">{u.role}</td>
//                 <td className="p-2 border capitalize">{u.permission || "—"}</td>
//               </tr>
//             ))}
//           </tbody>
//         </table>
//       </div>
//       {/* Invite User Modal */}
//       <InviteUserModal
//         open={isModalOpen}
//         onClose={() => setIsModalOpen(false)}
//         tenantId={tenantId ?? undefined}
//       />
//     </div>
//   );
// }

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
}

export default function SettingsPage() {
  const { id } = useParams(); // 👈 tenantId comes from URL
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

      // ✅ check membership of this tenant (not just any tenant)
      const { data: membership, error: memberError } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("tenant_id", id)
        .eq("user_id", user.id)
        .single();

      if (memberError || !membership) {
        router.push("/dashboard"); // no access
        return;
      }

      // fetch all members of this tenant
      const { data: members, error: membersError } = await supabase
        .from("tenant_members")
        .select("user_id, role")
        .eq("tenant_id", id);

      if (membersError || !members) {
        console.error(membersError);
        setLoading(false);
        return;
      }

      // fetch all users to map emails
      const { data: allUsers } = await supabase.auth.admin.listUsers();

      // fetch permissions
      const memberIds = members.map((m) => m.user_id);
      const { data: permissions } = await supabase
        .from("credential_permissions")
        .select("user_id, permission")
        .in("user_id", memberIds);

      const mapped = members.map((m) => {
        const found = allUsers?.users.find((u) => u.id === m.user_id);
        const userPerms =
          permissions?.filter((p) => p.user_id === m.user_id) || [];
        return {
          user_id: m.user_id,
          role: m.role,
          permission: userPerms.map((p) => p.permission).join(", "),
          email: found?.email ?? "Unknown",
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
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id}>
                <td className="p-2 border">{u.email}</td>
                <td className="p-2 border capitalize">{u.role}</td>
                <td className="p-2 border capitalize">
                  {u.permission || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite User Modal */}
      <InviteUserModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tenantId={id as string} // 👈 pass tenantId from URL
      />
    </div>
  );
}
