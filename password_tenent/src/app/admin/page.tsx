// "use client";

// import { useState, useEffect } from "react";
// import { useRouter } from "next/navigation";
// import { Card, CardHeader, CardTitle } from "@/components/ui/card";
// import { Button } from "@/components/ui/button";
// import CreateTenantModal from "../../components/CreateTenantModal";
// import CreateProjectModal from "@/components/CreateProjectModal";
// import { Edit2, Trash2 } from "lucide-react";
// import { supabase } from "@/lib/supabase";
// import { Project, Tenant } from "@/types/types";

// export default function AdminDashboard() {
//   const router = useRouter();

//   const [tenants, setTenants] = useState<Tenant[]>([]);
//   const [loading, setLoading] = useState(true);

//   const [userRole, setUserRole] = useState<string | null>(null);

//   const [openTenantModal, setOpenTenantModal] = useState(false);
//   const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

//   const [openProjectModal, setOpenProjectModal] = useState(false);
//   const [editingProject, setEditingProject] = useState<Project | null>(null);
//   const [activeTenantId, setActiveTenantId] = useState<string | null>(null);
//   const [userName, setUserName] = useState<string | null>(null);

//   useEffect(() => {
//     async function checkUserRoleAndLoad() {
//       const {
//         data: { user },
//       } = await supabase.auth.getUser();
//       if (!user) {
//         router.push("/login");
//         return;
//       }
//       if (user) {
//         // If you have user_metadata.name, else fallback to email
//         setUserName(user.user_metadata?.full_name || user.email);
//       }

//       const { data: tenantMembers, error: memberError } = await supabase
//         .from("tenant_members")
//         .select("role")
//         .eq("user_id", user.id);

//       const roles = tenantMembers?.map((m) => m.role?.toLowerCase()) || [];
//       let role = "user";
//       if (roles.includes("super_admin")) {
//         role = "super_admin";
//       } else if (roles.includes("admin")) {
//         role = "admin";
//       }
//       console.log("All roles for current user:", roles, "Selected role:", role);

//       if (memberError || role !== "super_admin") {
//         router.push("/dashboard");
//         return;
//       }

//       setUserRole(role);

//       try {
//         const res = await fetch("/api/tenants");
//         if (!res.ok) throw new Error("Failed to load tenants");
//         const tenantsData: Tenant[] = await res.json();
//         setTenants(tenantsData);
//       } catch (err) {
//         console.error("Error loading tenants", err);
//       } finally {
//         setLoading(false);
//       }
//     }
//     checkUserRoleAndLoad();
//   }, [router]);

//   if (loading) return <p className="p-6">Loading...</p>;

//   // ✅ Only super_admin can manage tenants
//   const canManageTenants = userRole === "super_admin";

//   // Tenant handlers
//   function handleEditTenant(tenant: Tenant) {
//     if (!canManageTenants) return;
//     setEditingTenant(tenant);
//     setOpenTenantModal(true);
//   }

//   async function handleDeleteTenant(id: string) {
//     if (!canManageTenants) return;
//     if (!confirm("Are you sure you want to delete this tenant?")) return;

//     try {
//       const res = await fetch(`/api/tenants/${id}`, { method: "DELETE" });
//       if (!res.ok) throw new Error("Failed to delete tenant");
//       setTenants((prev) => prev.filter((t) => t.id !== id));
//     } catch (err) {
//       console.error(err);
//       alert("Failed to delete tenant");
//     }
//   }

//   function handleTenantSaved(tenant: Tenant) {
//     setTenants((prev) => {
//       const index = prev.findIndex((t) => t.id === tenant.id);
//       if (index !== -1) {
//         const updated = [...prev];
//         updated[index] = {
//           ...tenant,
//           projects:
//             tenant.projects && tenant.projects.length > 0
//               ? tenant.projects
//               : prev[index].projects,
//         };
//         return updated;
//       }
//       return [...prev, tenant];
//     });
//     setEditingTenant(null);
//     setOpenTenantModal(false);
//   }
//   function handleProjectSaved(project: Project) {
//     setTenants((prev) =>
//       prev.map((t) => {
//         if (t.id !== activeTenantId) return t;
//         const updatedProjects = t.projects ? [...t.projects] : [];
//         const index = updatedProjects.findIndex((p) => p.id === project.id);
//         if (index !== -1) {
//           updatedProjects[index] = project;
//         } else {
//           updatedProjects.push(project);
//         }
//         return { ...t, projects: updatedProjects };
//       })
//     );
//     setEditingProject(null);
//     setActiveTenantId(null);
//     setOpenProjectModal(false);
//   }

//   return (
//     <div className="p-6 space-y-6">
//       <h1 className="text-2xl font-bold">Admin Dashboard</h1>

//       {userRole && (
//         <div className="text-right">
//           <p className="font-medium text-gray-700">
//             {userRole.toUpperCase()} • {userName || "Admin"}
//           </p>
//         </div>
//       )}

//       {canManageTenants && (
//         <Button
//           onClick={() => {
//             setEditingTenant(null);
//             setOpenTenantModal(true);
//           }}
//         >
//           Create New Tenant
//         </Button>
//       )}

//       <CreateTenantModal
//         open={openTenantModal}
//         tenant={editingTenant}
//         onClose={() => setOpenTenantModal(false)}
//         onCreated={handleTenantSaved}
//       />

//       <CreateProjectModal
//         open={openProjectModal}
//         project={editingProject}
//         tenantId={activeTenantId}
//         onClose={() => setOpenProjectModal(false)}
//         onSaved={handleProjectSaved}
//       />

//       <div className="space-y-3">
//         {tenants.length === 0 ? (
//           <p className="text-muted-foreground">No tenants found</p>
//         ) : (
//           tenants.map((t) =>
//             t?.name ? (
//               <Card key={t.id} className="w-full">
//                 <CardHeader className="flex justify-between items-center">
//                   <CardTitle>
//                     <a
//                       className="text-blue-600 underline cursor-pointer"
//                       onClick={() => router.push(`/dashboard/${t.id}`)}
//                     >
//                       {t.name}
//                     </a>
//                   </CardTitle>

//                   <div className="flex space-x-2">
//                     {canManageTenants && (
//                       <>
//                         <Button
//                           size="sm"
//                           variant="ghost"
//                           onClick={() => handleEditTenant(t)}
//                         >
//                           <Edit2 size={16} />
//                         </Button>
//                         <Button
//                           size="sm"
//                           variant="destructive"
//                           onClick={() => handleDeleteTenant(t.id)}
//                         >
//                           <Trash2 size={16} />
//                         </Button>
//                       </>
//                     )}
//                   </div>
//                 </CardHeader>
//               </Card>
//             ) : null
//           )
//         )}
//       </div>
//     </div>
//   );
// }

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CreateTenantModal from "../../components/CreateTenantModal";
import CreateProjectModal from "@/components/CreateProjectModal";
import InviteUserModal from "@/components/InviteUserModal"; // ✅ import
import { Edit2, Trash2, UserPlus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Project, Tenant } from "@/types/types";

export default function AdminDashboard() {
  const router = useRouter();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  const [userRole, setUserRole] = useState<string | null>(null);

  const [openTenantModal, setOpenTenantModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

  const [openProjectModal, setOpenProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);

  const [openInviteModal, setOpenInviteModal] = useState(false); // ✅ InviteUserModal
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    async function checkUserRoleAndLoad() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      if (user) {
        setUserName(user.user_metadata?.full_name || user.email);
      }

      const { data: tenantMembers, error: memberError } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("user_id", user.id);

      const roles = tenantMembers?.map((m) => m.role?.toLowerCase()) || [];
      let role = "user";
      if (roles.includes("super_admin")) {
        role = "super_admin";
      } else if (roles.includes("admin")) {
        role = "admin";
      }
      console.log("All roles for current user:", roles, "Selected role:", role);

      if (memberError || role !== "super_admin") {
        router.push("/dashboard");
        return;
      }

      setUserRole(role);

      try {
        const res = await fetch("/api/tenants");
        if (!res.ok) throw new Error("Failed to load tenants");
        const tenantsData: Tenant[] = await res.json();
        setTenants(tenantsData);
      } catch (err) {
        console.error("Error loading tenants", err);
      } finally {
        setLoading(false);
      }
    }
    checkUserRoleAndLoad();
  }, [router]);

  if (loading) return <p className="p-6">Loading...</p>;

  // ✅ Only super_admin can manage tenants
  const canManageTenants = userRole === "super_admin";

  // Tenant handlers
  function handleEditTenant(tenant: Tenant) {
    if (!canManageTenants) return;
    setEditingTenant(tenant);
    setOpenTenantModal(true);
  }

  async function handleDeleteTenant(id: string) {
    if (!canManageTenants) return;
    if (!confirm("Are you sure you want to delete this tenant?")) return;

    try {
      const res = await fetch(`/api/tenants/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete tenant");
      setTenants((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete tenant");
    }
  }

  function handleTenantSaved(tenant: Tenant) {
    setTenants((prev) => {
      const index = prev.findIndex((t) => t.id === tenant.id);
      if (index !== -1) {
        const updated = [...prev];
        updated[index] = {
          ...tenant,
          projects:
            tenant.projects && tenant.projects.length > 0
              ? tenant.projects
              : prev[index].projects,
        };
        return updated;
      }
      return [...prev, tenant];
    });
    setEditingTenant(null);
    setOpenTenantModal(false);
  }

  function handleProjectSaved(project: Project) {
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== activeTenantId) return t;
        const updatedProjects = t.projects ? [...t.projects] : [];
        const index = updatedProjects.findIndex((p) => p.id === project.id);
        if (index !== -1) {
          updatedProjects[index] = project;
        } else {
          updatedProjects.push(project);
        }
        return { ...t, projects: updatedProjects };
      })
    );
    setEditingProject(null);
    setActiveTenantId(null);
    setOpenProjectModal(false);
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>

      {userRole && (
        <div className="text-right">
          <p className="font-medium text-gray-700">
            {userRole.toUpperCase()} • {userName || "Admin"}
          </p>
        </div>
      )}

      <div className="flex gap-3">
        {canManageTenants && (
          <>
            <Button
              onClick={() => {
                setEditingTenant(null);
                setOpenTenantModal(true);
              }}
            >
              Create New Tenant
            </Button>

            <Button
              variant="outline"
              onClick={() => {
                setOpenInviteModal(true);
              }}
            >
              <UserPlus className="mr-1 h-4 w-4" />
              Invite User
            </Button>
          </>
        )}
      </div>

      {/* ✅ Modals */}
      <CreateTenantModal
        open={openTenantModal}
        tenant={editingTenant}
        onClose={() => setOpenTenantModal(false)}
        onCreated={handleTenantSaved}
      />

      <CreateProjectModal
        open={openProjectModal}
        project={editingProject}
        tenantId={activeTenantId}
        onClose={() => setOpenProjectModal(false)}
        onSaved={handleProjectSaved}
      />

      <InviteUserModal
        open={openInviteModal}
        onClose={() => setOpenInviteModal(false)}
      />

      <div className="space-y-3">
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No tenants found</p>
        ) : (
          tenants.map((t) =>
            t?.name ? (
              <Card key={t.id} className="w-full">
                <CardHeader className="flex justify-between items-center">
                  <CardTitle>
                    <a
                      className="text-blue-600 underline cursor-pointer"
                      onClick={() => router.push(`/dashboard/${t.id}`)}
                    >
                      {t.name}
                    </a>
                  </CardTitle>

                  <div className="flex space-x-2">
                    {canManageTenants && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEditTenant(t)}
                        >
                          <Edit2 size={16} />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteTenant(t.id)}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </>
                    )}
                  </div>
                </CardHeader>
              </Card>
            ) : null
          )
        )}
      </div>
    </div>
  );
}
