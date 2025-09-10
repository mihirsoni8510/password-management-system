// "use client";

// import { useEffect, useState } from "react";
// import { useParams, useRouter } from "next/navigation";
// import { Button } from "@/components/ui/button";
// import CreateProjectModal from "@/components/CreateProjectModal";
// import CreateCredentialsModal from "@/components/CreateCredentialModal";

// import { Project, Credential } from "@/types/types";
// import { Card } from "@/components/ui/card";

// import {
//   Table,
//   TableBody,
//   TableCell,
//   TableHead,
//   TableHeader,
//   TableRow,
// } from "@/components/ui/table";
// import { Copy } from "lucide-react";

// export default function ProjectDetails() {
//   const { id } = useParams();
//   const router = useRouter();

//   const [project, setProject] = useState<Project | null>(null);
//   const [credentials, setCredentials] = useState<Credential[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [credLoading, setCredLoading] = useState(true);

//   const [editOpen, setEditOpen] = useState(false);
//   const [credOpen, setCredOpen] = useState(false);
//   const [editingCred, setEditingCred] = useState<Credential | null>(null);

//   // Load project details
//   useEffect(() => {
//     async function fetchProject() {
//       const res = await fetch(`/api/projects/${id}`, {
//         credentials: "include",
//       });

//       if (res.ok) setProject(await res.json());
//       setLoading(false);
//     }
//     fetchProject();
//   }, [id]);

//   // Load credentials for this project
//   useEffect(() => {
//     async function fetchCredentials() {
//       setCredLoading(true);
//       const res = await fetch(`/api/projects/${id}/credentials`, {
//         credentials: "include",
//       });

//       if (res.ok) setCredentials(await res.json());
//       setCredLoading(false);
//     }
//     if (id) fetchCredentials();
//   }, [id]);

//   async function handleDeleteProject() {
//     if (!confirm("Are you sure you want to delete this project?")) return;

//     const res = await fetch(`/api/projects/${id}`, {
//       method: "DELETE",
//       credentials: "include",
//     });

//     if (res.ok) {
//       router.push("/dashboard");
//     } else {
//       alert("Failed to delete project");
//     }
//   }

//   async function handleDeleteCred(credId: string) {
//     console.log("Deleting credential:", credId);
//     if (!confirm("Delete this credential?")) return;

//     const res = await fetch(`/api/projects/${id}/credentials`, {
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

//   return (
//     <div className="p-6 space-y-6">
//       {/* Project Info */}
//       <h1 className="text-2xl font-bold">{project.name} Dashboard</h1>

//       <div className="space-x-2">
//         <Button onClick={() => setEditOpen(true)}>Edit Project</Button>
//         <Button variant="destructive" onClick={handleDeleteProject}>
//           Delete Project
//         </Button>
//       </div>

//       <CreateProjectModal
//         open={editOpen}
//         onClose={() => setEditOpen(false)}
//         project={project}
//         tenantId={project.tenant_id}
//         onSaved={(updated) => setProject(updated)}
//       />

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
//           <div className="flex gap-2">
//             <Button
//               onClick={() => {
//                 setEditingCred(null);
//                 setCredOpen(true);
//               }}
//             >
//               Add Credential
//             </Button>
//           </div>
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
//                   <TableHead className="text-right">Actions</TableHead>
//                 </TableRow>
//               </TableHeader>
//               <TableBody>
//                 {credentials.map((cred) => (
//                   <TableRow key={cred.id}>
//                     <TableCell className="font-medium">
//                       {cred.service_name}
//                     </TableCell>
//                     <TableCell className="break-all">
//                       {cred.url ? (
//                         <a
//                           href={cred.url}
//                           target="_blank"
//                           rel="noopener noreferrer"
//                           className="text-blue-600 hover:underline"
//                         >
//                           {cred.url}
//                         </a>
//                       ) : (
//                         "-"
//                       )}
//                     </TableCell>

//                     <TableCell>{cred.email || "-"}</TableCell>
//                     <TableCell className="flex items-center gap-2">
//                       <span>{cred.password || "-"}</span>
//                       {cred.password && (
//                         <Copy
//                           className="w-4 h-4 cursor-pointer text-gray-500 hover:text-gray-700"
//                           onClick={() => {
//                             navigator.clipboard.writeText(cred.password!);
//                             alert("Password copied!");
//                           }}
//                         />
//                       )}
//                     </TableCell>
//                     <TableCell className="text-right space-x-2">
//                       <Button
//                         size="sm"
//                         onClick={() => {
//                           setEditingCred(cred);
//                           setCredOpen(true);
//                         }}
//                       >
//                         Edit
//                       </Button>
//                       <Button
//                         size="sm"
//                         variant="destructive"
//                         onClick={() => handleDeleteCred(cred.id)}
//                       >
//                         Delete
//                       </Button>
//                     </TableCell>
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
//         projectId={typeof id === "string" ? id : ""}
//         onClose={() => setCredOpen(false)}
//         onSaved={(cred) => {
//           if (editingCred) {
//             // update existing credential in list
//             setCredentials((prev) =>
//               prev.map((c) => (c.id === cred.id ? cred : c))
//             );
//           } else {
//             // add new credential to list
//             setCredentials((prev) => [cred, ...prev]);
//           }
//         }}
//       />

//       <Button variant="outline" onClick={() => router.back()}>
//         Back
//       </Button>
//     </div>
//   );
// }
// projects/[id]/page.tsx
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

import { Copy, UserPlus, Shield, X } from "lucide-react";
import { User } from "@supabase/supabase-js";

export default function ProjectDetails() {
  const { id } = useParams();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [credLoading, setCredLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [credOpen, setCredOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<Credential | null>(null);

  // NEW: permission modal state
  const [permissionCred, setPermissionCred] = useState<Credential | null>(null);

  // Load project details
  useEffect(() => {
    async function fetchProject() {
      const res = await fetch(`/api/projects/${id}`, {
        credentials: "include",
      });

      if (res.ok) setProject(await res.json());
      setLoading(false);
    }
    fetchProject();
  }, [id]);

  // Load credentials for this project
  useEffect(() => {
    async function fetchCredentials() {
      setCredLoading(true);
      const res = await fetch(`/api/projects/${id}/credentials`, {
        credentials: "include",
      });

      if (res.ok) setCredentials(await res.json());
      setCredLoading(false);
    }
    if (id) fetchCredentials();
  }, [id]);

  async function handleDeleteProject() {
    if (!confirm("Are you sure you want to delete this project?")) return;

    const res = await fetch(`/api/projects/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      router.push("/dashboard");
    } else {
      alert("Failed to delete project");
    }
  }

  async function handleDeleteCred(credId: string) {
    if (!confirm("Delete this credential?")) return;

    const res = await fetch(`/api/projects/${id}/credentials`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: credId }),
      credentials: "include",
    });

    if (res.ok) {
      setCredentials((prev) => prev.filter((c) => c.id !== credId));
    } else {
      const errorData = await res.json();
      alert("Failed to delete credential: " + errorData.error);
    }
  }

  if (loading) return <p className="p-6">Loading...</p>;
  if (!project) return <p className="p-6">Project not found</p>;

  return (
    <div className="p-6 space-y-6">
      {/* Project Info */}
      <h1 className="text-2xl font-bold">{project.name} Dashboard</h1>

      <div className="space-x-2">
        <Button onClick={() => setEditOpen(true)}>Edit Project</Button>
        <Button variant="destructive" onClick={handleDeleteProject}>
          Delete Project
        </Button>
      </div>

      <CreateProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        tenantId={project.tenant_id}
        onSaved={(updated) => setProject(updated)}
      />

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
          <Button
            onClick={() => {
              setEditingCred(null);
              setCredOpen(true);
            }}
          >
            Add Credential
          </Button>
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {credentials.map((cred) => (
                  <TableRow key={cred.id}>
                    <TableCell className="font-medium">
                      {cred.service_name}
                    </TableCell>
                    <TableCell className="break-all">
                      {cred.url ? (
                        <a
                          href={cred.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {cred.url}
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>

                    <TableCell>{cred.email || "-"}</TableCell>
                    <TableCell className="flex items-center gap-2">
                      <span>{cred.password || "-"}</span>
                      {cred.password && (
                        <Copy
                          className="w-4 h-4 cursor-pointer text-gray-500 hover:text-gray-700"
                          onClick={() => {
                            navigator.clipboard.writeText(cred.password!);
                            alert("Password copied!");
                          }}
                        />
                      )}
                    </TableCell>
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
                        onClick={() => handleDeleteCred(cred.id)}
                      >
                        Delete
                      </Button>
                      {/* Manage Permissions with Icon */}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPermissionCred(cred)}
                      >
                        <Shield className="w-4 h-4 mr-1" />
                        Manage
                      </Button>
                    </TableCell>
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
        projectId={typeof id === "string" ? id : ""}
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

      {/* NEW: Permission Modal */}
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
  const [users, setUsers] = useState<User[]>([]); // 👈 state for users

  useEffect(() => {
    async function fetchPermissions() {
      setLoading(true);
      const res = await fetch(
        `/api/projects/${credential.project_id}/credentials/${credential.id}/permission`,
        { credentials: "include" }
      );
      if (res.ok) setPermissions(await res.json());
      setLoading(false);
    }
    fetchPermissions();
  }, [credential]);

  // 👇 fetch tenant users here
  useEffect(() => {
    async function fetchUsers() {
      const res = await fetch(`/api/projects/${credential.project_id}/users`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data); // expected: [{id, name}]
      }
    }
    fetchUsers();
  }, [credential]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
      <Card className="p-6 w-[500px] max-h-[80vh] overflow-y-auto">
        {/* ... existing code ... */}

        <div className="mt-4">
          <GrantPermissionModal
            credentialId={credential.id}
            users={users} // 👈 pass fetched users here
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
      </Card>
    </div>
  );
}
