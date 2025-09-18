// "use client";

// import { useEffect, useState } from "react";
// import { useParams, useRouter } from "next/navigation";
// import { Button } from "@/components/ui/button";
// import CreateProjectModal from "@/components/CreateProjectModal";
// import CreateCredentialsModal from "@/components/CreateCredentialModal";
// import GrantPermissionModal from "@/components/GrantPermissionModal";

// import { Project, Credential, Permission } from "@/types/types";
// import { Card } from "@/components/ui/card";

// import {
//   Table,
//   TableBody,
//   TableCell,
//   TableHead,
//   TableHeader,
//   TableRow,
// } from "@/components/ui/table";

// import { Shield } from "lucide-react";
// import { supabase } from "@/lib/supabase";

// export default function ProjectDetails() {
//   const { id, proid } = useParams();
//   const router = useRouter();

//   const [project, setProject] = useState<Project | null>(null);
//   const [credentials, setCredentials] = useState<Credential[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [credLoading, setCredLoading] = useState(true);
//   const [role, setRole] = useState<string | null>(null);

//   const [editOpen, setEditOpen] = useState(false);
//   const [credOpen, setCredOpen] = useState(false);
//   const [editingCred, setEditingCred] = useState<Credential | null>(null);

//   // Permission modal
//   const [permissionCred, setPermissionCred] = useState<Credential | null>(null);

//   // Delete confirmation modal
//   const [deleteModalOpen, setDeleteModalOpen] = useState(false);
//   const [deleteProjectName, setDeleteProjectName] = useState("");
//   const [deleteConfirmText, setDeleteConfirmText] = useState("");
//   const [deleteLoading, setDeleteLoading] = useState(false);

//   // Fetch current user role
//   useEffect(() => {
//     async function fetchUserRole() {
//       const {
//         data: { user },
//       } = await supabase.auth.getUser();

//       if (!user) {
//         setRole(null);
//         return;
//       }

//       const { data: tenantMembers, error } = await supabase
//         .from("tenant_members")
//         .select("role")
//         .eq("user_id", user.id);

//       if (error || !tenantMembers) {
//         setRole(null);
//         return;
//       }

//       if (tenantMembers.some((m) => m.role === "super_admin")) {
//         setRole("super_admin");
//       } else if (tenantMembers.some((m) => m.role === "admin")) {
//         setRole("admin");
//       } else {
//         setRole("user");
//       }
//     }
//     fetchUserRole();
//   }, []);

//   // Load project details (✅ use proid)
//   useEffect(() => {
//     async function fetchProject() {
//       const res = await fetch(`/api/projects/${proid}`, {
//         credentials: "include",
//       });

//       if (res.ok) setProject(await res.json());
//       setLoading(false);
//     }
//     if (proid) fetchProject();
//   }, [proid]);

//   // Load credentials (✅ use proid)
//   useEffect(() => {
//     async function fetchCredentials() {
//       setCredLoading(true);

//       const {
//         data: { user },
//       } = await supabase.auth.getUser();

//       if (!user) {
//         setCredentials([]);
//         setCredLoading(false);
//         return;
//       }

//       if (role === "admin" || role === "super_admin") {
//         const res = await fetch(`/api/projects/${proid}/credentials`, {
//           credentials: "include",
//         });
//         if (res.ok) setCredentials(await res.json());
//       } else {
//         const res = await fetch(`/api/projects/${proid}/users/cred`, {
//           credentials: "include",
//         });

//         if (!res.ok) {
//           setCredentials([]);
//         } else {
//           const creds: Credential[] = await res.json();
//           setCredentials(creds);
//         }
//       }

//       setCredLoading(false);
//     }

//     if (proid && role !== null) fetchCredentials();
//   }, [proid, role]);

//   function openDeleteModal() {
//     setDeleteModalOpen(true);
//     setDeleteProjectName("");
//     setDeleteConfirmText("");
//   }

//   function closeDeleteModal() {
//     setDeleteModalOpen(false);
//     setDeleteProjectName("");
//     setDeleteConfirmText("");
//     setDeleteLoading(false);
//   }

//   async function handleDeleteProject() {
//     if (!project) return;

//     if (
//       deleteProjectName !== project.name ||
//       deleteConfirmText !== "delete my project"
//     ) {
//       return;
//     }

//     setDeleteLoading(true);

//     const res = await fetch(`/api/projects/${proid}`, {
//       method: "DELETE",
//       credentials: "include",
//     });

//     if (res.ok) {
//       router.push(`/dashboard/${id}`); 
//     } else {
//       alert("Failed to delete project");
//       setDeleteLoading(false);
//     }
//   }

//   async function handleDeleteCred(credId: string) {
//     if (!confirm("Delete this credential?")) return;

//     const res = await fetch(`/api/projects/${proid}/credentials`, {
//       method: "DELETE",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify({ id: credId }),
//       credentials: "include",
//     });

//     if (res.ok) {
//       setCredentials((prev) => prev.filter((c) => c.id !== credId));
//     } else {
//       const errorData = await res.json();
//       alert("Failed to delete credential: " + errorData.error);
//     }
//   }

//   if (loading) return <p className="p-6">Loading...</p>;
//   if (!project) return <p className="p-6">Project not found</p>;

//   const isDeleteEnabled =
//     project &&
//     deleteProjectName === project.name &&
//     deleteConfirmText === "delete my project";

//   return (
//     <div className="p-6 space-y-6">
//       {/* Project Info */}
//       <h1 className="text-2xl font-bold">{project.name} Dashboard</h1>

//       <div className="space-x-2">
//         {(role === "admin" || role === "super_admin") && (
//           <>
//             <Button onClick={() => setEditOpen(true)}>Edit Project</Button>
//             <Button variant="destructive" onClick={openDeleteModal}>
//               Delete Project
//             </Button>
//           </>
//         )}
//       </div>

//       <CreateProjectModal
//         open={editOpen}
//         onClose={() => setEditOpen(false)}
//         project={project}
//         tenantId={project.tenant_id}
//         onSaved={(updated) => setProject(updated)}
//       />

//       {/* Delete Confirmation Modal */}
//       {deleteModalOpen && (
//         <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
//           <Card className="p-6 w-[500px] max-w-[90vw]">
//             <div className="space-y-4">
//               <div>
//                 <h2 className="text-xl font-semibold text-gray-900">
//                   Delete Project
//                 </h2>
//                 <p className="text-gray-600 mt-2">
//                   This will permanently delete the project and related resources
//                   like Deployments, Domains and Environment Variables.
//                 </p>
//               </div>

//               <div className="space-y-4">
//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-2">
//                     To confirm, type &quot;{project?.name}&quot;
//                   </label>
//                   <input
//                     type="text"
//                     value={deleteProjectName}
//                     onChange={(e) => setDeleteProjectName(e.target.value)}
//                     className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
//                   />
//                 </div>

//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-2">
//                     To confirm, type &quot;delete my project&quot;
//                   </label>
//                   <input
//                     type="text"
//                     value={deleteConfirmText}
//                     onChange={(e) => setDeleteConfirmText(e.target.value)}
//                     className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
//                   />
//                 </div>
//               </div>

//               <div className="flex justify-end space-x-3 pt-4">
//                 <Button
//                   variant="outline"
//                   onClick={closeDeleteModal}
//                   disabled={deleteLoading}
//                 >
//                   Cancel
//                 </Button>
//                 <Button
//                   variant="destructive"
//                   onClick={handleDeleteProject}
//                   disabled={!isDeleteEnabled || deleteLoading}
//                   className={`${
//                     !isDeleteEnabled ? "opacity-50 cursor-not-allowed" : ""
//                   }`}
//                 >
//                   {deleteLoading ? "Deleting..." : "Delete Project"}
//                 </Button>
//               </div>
//             </div>
//           </Card>
//         </div>
//       )}

//       {/* Project Metadata */}
//       <div className="mt-4 border p-3 rounded">
//         <h2 className="font-semibold">Details</h2>
//         <p>Project Name: {project.name}</p>
//         <p>Client Name: {project.client_name}</p>
//         <p>
//           Start Date:{" "}
//           {project.start_date
//             ? new Date(project.start_date).toLocaleDateString()
//             : "N/A"}
//         </p>
//       </div>

//       {/* Credentials Section */}
//       <div className="mt-6">
//         <div className="flex justify-between items-center mb-3">
//           <h2 className="text-xl font-semibold">Credentials</h2>
//           {(role === "admin" || role === "super_admin") && (
//             <Button
//               onClick={() => {
//                 setEditingCred(null);
//                 setCredOpen(true);
//               }}
//             >
//               Add Credential
//             </Button>
//           )}
//         </div>

//         {credLoading ? (
//           <p>Loading credentials...</p>
//         ) : credentials.length === 0 ? (
//           <p className="text-gray-500">No credentials yet.</p>
//         ) : (
//           <Card>
//             <Table>
//               <TableHeader>
//                 <TableRow>
//                   <TableHead>Service</TableHead>
//                   <TableHead>URL</TableHead>
//                   <TableHead>Email</TableHead>
//                   <TableHead>Password</TableHead>
//                   {(role === "admin" || role === "super_admin") && (
//                     <>
//                       <TableHead className="text-right">Actions</TableHead>
//                       <TableHead className="text-right">Manage</TableHead>
//                     </>
//                   )}
//                 </TableRow>
//               </TableHeader>
//               <TableBody>
//                 {credentials.map((cred) => (
//                   <TableRow key={cred.id}>
//                     <TableCell className="font-medium">
//                       {cred.service_name}
//                     </TableCell>

//                     <TableCell className="max-w-[200px] truncate">
//                       {cred.url ? (
//                         <a
//                           href={cred.url}
//                           target="_blank"
//                           rel="noopener noreferrer"
//                           className="text-blue-600 hover:underline"
//                           title={cred.url}
//                         >
//                           {cred.url}
//                         </a>
//                       ) : (
//                         "-"
//                       )}
//                     </TableCell>

//                     <TableCell>{cred.email || "-"}</TableCell>

//                     <TableCell
//                       className="cursor-pointer text-gray-700 hover:text-black"
//                       onClick={() => {
//                         if (cred.password) {
//                           navigator.clipboard.writeText(cred.password);
//                           alert("Password copied!");
//                         }
//                       }}
//                     >
//                       {cred.password || "-"}
//                     </TableCell>

//                     {(role === "admin" || role === "super_admin") && (
//                       <TableCell className="text-right space-x-2">
//                         <Button
//                           size="sm"
//                           onClick={() => {
//                             setEditingCred(cred);
//                             setCredOpen(true);
//                           }}
//                         >
//                           Edit
//                         </Button>
//                         <Button
//                           size="sm"
//                           variant="destructive"
//                           onClick={() => handleDeleteCred(cred.id)}
//                         >
//                           Delete
//                         </Button>
//                       </TableCell>
//                     )}

//                     {(role === "admin" || role === "super_admin") && (
//                       <TableCell className="text-right">
//                         <Button
//                           size="sm"
//                           variant="outline"
//                           onClick={() => setPermissionCred(cred)}
//                         >
//                           <Shield className="w-4 h-4 mr-1" />
//                           Manage
//                         </Button>
//                       </TableCell>
//                     )}
//                   </TableRow>
//                 ))}
//               </TableBody>
//             </Table>
//           </Card>
//         )}
//       </div>

//       <CreateCredentialsModal
//         open={credOpen}
//         credential={editingCred}
//         projectId={typeof proid === "string" ? proid : ""} // ✅ pass proid
//         onClose={() => setCredOpen(false)}
//         onSaved={(cred) => {
//           if (editingCred) {
//             setCredentials((prev) =>
//               prev.map((c) => (c.id === cred.id ? cred : c))
//             );
//           } else {
//             setCredentials((prev) => [cred, ...prev]);
//           }
//         }}
//       />

//       {permissionCred && (
//         <PermissionModal
//           credential={permissionCred}
//           onClose={() => setPermissionCred(null)}
//         />
//       )}

//       <Button variant="outline" onClick={() => router.back()}>
//         Back
//       </Button>
//     </div>
//   );
// }

// function PermissionModal({
//   credential,
//   onClose,
// }: {
//   credential: Credential;
//   onClose: () => void;
// }) {
//   const [permissions, setPermissions] = useState<Permission[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
//   const [currentUserId, setCurrentUserId] = useState<string>("");

//   useEffect(() => {
//     supabase.auth.getUser().then(({ data }) => {
//       if (data.user) setCurrentUserId(data.user.id);
//     });
//   }, []);

//   useEffect(() => {
//     if (!currentUserId) return;

//     async function fetchPermissions() {
//       setLoading(true);
//       const res = await fetch(
//         `/api/projects/${credential.project_id}/credentials/${credential.id}/permission`,
//         {
//           headers: { "x-user-id": currentUserId },
//         }
//       );
//       if (res.ok) setPermissions(await res.json());
//       setLoading(false);
//     }

//     async function fetchUsers() {
//       const res = await fetch(`/api/projects/${credential.project_id}/users`);
//       if (res.ok) {
//         const data = await res.json();
//         const mappedUsers = data.map((u: { id: string; name: string }) => ({
//           id: u.id,
//           name: u.name,
//         }));
//         setUsers(mappedUsers);
//       }
//     }

//     fetchPermissions();
//     fetchUsers();
//   }, [currentUserId, credential]);

//   return (
//     <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
//       <Card className="p-6 w-[500px] max-h-[80vh] overflow-y-auto">
//         {loading && <p>Loading permissions...</p>}

//         <div className="mt-4">
//           <GrantPermissionModal
//             credentialId={credential.id}
//             credential={credential}
//             users={users}
//             onGrant={(newPerm) => {
//               if (
//                 "id" in newPerm &&
//                 "user_id" in newPerm &&
//                 "permission" in newPerm
//               ) {
//                 setPermissions((prev) => [newPerm, ...prev]);
//               } else if ("success" in newPerm) {
//                 if (!newPerm.success && newPerm.message) {
//                   alert(newPerm.message);
//                 }
//               }
//             }}
//             onCancel={onClose}
//           />
//         </div>
//       </Card>
//     </div>
//   );
// }


"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import CreateProjectModal from "@/components/CreateProjectModal";
import CreateCredentialsModal from "@/components/CreateCredentialModal";
import GrantPermissionModal from "@/components/GrantPermissionModal";

import { Project, Credential, Permission } from "@/types/types";
import { Card } from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Shield } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ProjectDetails() {
  const { id, proid } = useParams();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [credLoading, setCredLoading] = useState(true);
  const [role, setRole] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [credOpen, setCredOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<Credential | null>(null);

  // Permission modal
  const [permissionCred, setPermissionCred] = useState<Credential | null>(null);

  // Project delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteProjectName, setDeleteProjectName] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Credential delete modal
  const [deleteCredModalOpen, setDeleteCredModalOpen] = useState(false);
  const [deleteCred, setDeleteCred] = useState<Credential | null>(null);
  const [deleteCredConfirmText, setDeleteCredConfirmText] = useState("");
  const [deleteCredLoading, setDeleteCredLoading] = useState(false);

  // Fetch current user role
  useEffect(() => {
    async function fetchUserRole() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setRole(null);
        return;
      }

      const { data: tenantMembers, error } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("user_id", user.id);

      if (error || !tenantMembers) {
        setRole(null);
        return;
      }

      if (tenantMembers.some((m) => m.role === "super_admin")) {
        setRole("super_admin");
      } else if (tenantMembers.some((m) => m.role === "admin")) {
        setRole("admin");
      } else {
        setRole("user");
      }
    }
    fetchUserRole();
  }, []);

  // Load project details
  useEffect(() => {
    async function fetchProject() {
      const res = await fetch(`/api/projects/${proid}`, {
        credentials: "include",
      });

      if (res.ok) setProject(await res.json());
      setLoading(false);
    }
    if (proid) fetchProject();
  }, [proid]);

  // Load credentials
  useEffect(() => {
    async function fetchCredentials() {
      setCredLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setCredentials([]);
        setCredLoading(false);
        return;
      }

      if (role === "admin" || role === "super_admin") {
        const res = await fetch(`/api/projects/${proid}/credentials`, {
          credentials: "include",
        });
        if (res.ok) setCredentials(await res.json());
      } else {
        const res = await fetch(`/api/projects/${proid}/users/cred`, {
          credentials: "include",
        });

        if (!res.ok) {
          setCredentials([]);
        } else {
          const creds: Credential[] = await res.json();
          setCredentials(creds);
        }
      }

      setCredLoading(false);
    }

    if (proid && role !== null) fetchCredentials();
  }, [proid, role]);

  // Project delete
  function openDeleteModal() {
    setDeleteModalOpen(true);
    setDeleteProjectName("");
    setDeleteConfirmText("");
  }

  function closeDeleteModal() {
    setDeleteModalOpen(false);
    setDeleteProjectName("");
    setDeleteConfirmText("");
    setDeleteLoading(false);
  }

  async function handleDeleteProject() {
    if (!project) return;

    if (
      deleteProjectName !== project.name ||
      deleteConfirmText !== "delete my project"
    ) {
      return;
    }

    setDeleteLoading(true);

    const res = await fetch(`/api/projects/${proid}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      router.push(`/dashboard/${id}`);
    } else {
      alert("Failed to delete project");
      setDeleteLoading(false);
    }
  }

  // Credential delete
  function openDeleteCredModal(cred: Credential) {
    setDeleteCred(cred);
    setDeleteCredConfirmText("");
    setDeleteCredModalOpen(true);
  }

  function closeDeleteCredModal() {
    setDeleteCred(null);
    setDeleteCredConfirmText("");
    setDeleteCredLoading(false);
    setDeleteCredModalOpen(false);
  }

  async function handleDeleteCredConfirm() {
    if (!deleteCred) return;

    if (deleteCredConfirmText !== "delete my credential") {
      return;
    }

    setDeleteCredLoading(true);

    const res = await fetch(`/api/projects/${proid}/credentials`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: deleteCred.id }),
      credentials: "include",
    });

    if (res.ok) {
      setCredentials((prev) => prev.filter((c) => c.id !== deleteCred.id));
      closeDeleteCredModal();
    } else {
      const errorData = await res.json();
      alert("Failed to delete credential: " + errorData.error);
      setDeleteCredLoading(false);
    }
  }

  if (loading) return <p className="p-6">Loading...</p>;
  if (!project) return <p className="p-6">Project not found</p>;

  const isDeleteEnabled =
    project &&
    deleteProjectName === project.name &&
    deleteConfirmText === "delete my project";

  return (
    <div className="p-6 space-y-6">
      {/* Project Info */}
      <h1 className="text-2xl font-bold">{project.name} Dashboard</h1>

      <div className="space-x-2">
        {(role === "admin" || role === "super_admin") && (
          <>
            <Button onClick={() => setEditOpen(true)}>Edit Project</Button>
            <Button variant="destructive" onClick={openDeleteModal}>
              Delete Project
            </Button>
          </>
        )}
      </div>

      <CreateProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        tenantId={project.tenant_id}
        onSaved={(updated) => setProject(updated)}
      />

      {/* Delete Project Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 w-[500px] max-w-[90vw]">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Delete Project
                </h2>
                <p className="text-gray-600 mt-2">
                  This will permanently delete the project and related resources
                  like Deployments, Domains and Environment Variables.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type &quot;{project?.name}&quot;
                  </label>
                  <input
                    type="text"
                    value={deleteProjectName}
                    onChange={(e) => setDeleteProjectName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type &quot;delete my project&quot;
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <Button
                  variant="outline"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteProject}
                  disabled={!isDeleteEnabled || deleteLoading}
                  className={`${
                    !isDeleteEnabled ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  {deleteLoading ? "Deleting..." : "Delete Project"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Delete Credential Modal */}
      {deleteCredModalOpen && deleteCred && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 w-[500px] max-w-[90vw]">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Delete Credential
                </h2>
                <p className="text-gray-600 mt-2">
                  This will permanently delete the credential for{" "}
                  <span className="font-medium">{deleteCred.service_name}</span>.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  To confirm, type &quot;delete my credential&quot;
                </label>
                <input
                  type="text"
                  value={deleteCredConfirmText}
                  onChange={(e) => setDeleteCredConfirmText(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <Button
                  variant="outline"
                  onClick={closeDeleteCredModal}
                  disabled={deleteCredLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteCredConfirm}
                  disabled={
                    deleteCredConfirmText !== "delete my credential" ||
                    deleteCredLoading
                  }
                  className={`${
                    deleteCredConfirmText !== "delete my credential"
                      ? "opacity-50 cursor-not-allowed"
                      : ""
                  }`}
                >
                  {deleteCredLoading ? "Deleting..." : "Delete Credential"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Project Metadata */}
      <div className="mt-4 border p-3 rounded">
        <h2 className="font-semibold">Details</h2>
        <p>Project Name: {project.name}</p>
        <p>Client Name: {project.client_name}</p>
        <p>
          Start Date:{" "}
          {project.start_date
            ? new Date(project.start_date).toLocaleDateString()
            : "N/A"}
        </p>
      </div>

      {/* Credentials Section */}
      <div className="mt-6">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-xl font-semibold">Credentials</h2>
          {(role === "admin" || role === "super_admin") && (
            <Button
              onClick={() => {
                setEditingCred(null);
                setCredOpen(true);
              }}
            >
              Add Credential
            </Button>
          )}
        </div>

        {credLoading ? (
          <p>Loading credentials...</p>
        ) : credentials.length === 0 ? (
          <p className="text-gray-500">No credentials yet.</p>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Password</TableHead>
                  {(role === "admin" || role === "super_admin") && (
                    <>
                      <TableHead className="text-right">Actions</TableHead>
                      <TableHead className="text-right">Manage</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {credentials.map((cred) => (
                  <TableRow key={cred.id}>
                    <TableCell className="font-medium">
                      {cred.service_name}
                    </TableCell>

                    <TableCell className="max-w-[200px] truncate">
                      {cred.url ? (
                        <a
                          href={cred.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                          title={cred.url}
                        >
                          {cred.url}
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>

                    <TableCell>{cred.email || "-"}</TableCell>

                    <TableCell
                      className="cursor-pointer text-gray-700 hover:text-black"
                      onClick={() => {
                        if (cred.password) {
                          navigator.clipboard.writeText(cred.password);
                          alert("Password copied!");
                        }
                      }}
                    >
                      {cred.password || "-"}
                    </TableCell>

                    {(role === "admin" || role === "super_admin") && (
                      <TableCell className="text-right space-x-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            setEditingCred(cred);
                            setCredOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => openDeleteCredModal(cred)}
                        >
                          Delete
                        </Button>
                      </TableCell>
                    )}

                    {(role === "admin" || role === "super_admin") && (
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPermissionCred(cred)}
                        >
                          <Shield className="w-4 h-4 mr-1" />
                          Manage
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <CreateCredentialsModal
        open={credOpen}
        credential={editingCred}
        projectId={typeof proid === "string" ? proid : ""} // ✅ pass proid
        onClose={() => setCredOpen(false)}
        onSaved={(cred) => {
          if (editingCred) {
            setCredentials((prev) =>
              prev.map((c) => (c.id === cred.id ? cred : c))
            );
          } else {
            setCredentials((prev) => [cred, ...prev]);
          }
        }}
      />

      {permissionCred && (
        <PermissionModal
          credential={permissionCred}
          onClose={() => setPermissionCred(null)}
        />
      )}

      <Button variant="outline" onClick={() => router.back()}>
        Back
      </Button>
    </div>
  );
}

function PermissionModal({
  credential,
  onClose,
}: {
  credential: Credential;
  onClose: () => void;
}) {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setCurrentUserId(data.user.id);
    });
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    async function fetchPermissions() {
      setLoading(true);
      const res = await fetch(
        `/api/projects/${credential.project_id}/credentials/${credential.id}/permission`,
        {
          headers: { "x-user-id": currentUserId },
        }
      );
      if (res.ok) setPermissions(await res.json());
      setLoading(false);
    }

    async function fetchUsers() {
      const res = await fetch(`/api/projects/${credential.project_id}/users`);
      if (res.ok) {
        const data = await res.json();
        const mappedUsers = data.map((u: { id: string; name: string }) => ({
          id: u.id,
          name: u.name,
        }));
        setUsers(mappedUsers);
      }
    }

    fetchPermissions();
    fetchUsers();
  }, [currentUserId, credential]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
      <Card className="p-6 w-[500px] max-h-[80vh] overflow-y-auto">
        {loading && <p>Loading permissions...</p>}

        <div className="mt-4">
          <GrantPermissionModal
            credentialId={credential.id}
            credential={credential}
            users={users}
            onGrant={(newPerm) => {
              if (
                "id" in newPerm &&
                "user_id" in newPerm &&
                "permission" in newPerm
              ) {
                setPermissions((prev) => [newPerm, ...prev]);
              } else if ("success" in newPerm) {
                if (!newPerm.success && newPerm.message) {
                  alert(newPerm.message);
                }
              }
            }}
          />
        </div>

        
        <div className="mt-6 flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </Card>
    </div>
  );
}

