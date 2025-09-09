"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import CreateProjectModal from "@/components/CreateProjectModal";


interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  created_at: string;
}

export default function ProjectDetails() {
  const { id } = useParams();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    async function fetchProject() {
      const res = await fetch(`/api/projects/${id}`);
      if (res.ok) {
        setProject(await res.json());
      }
      setLoading(false);
    }
    fetchProject();
  }, [id]);

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete this project?")) return;
    const res = await fetch("/api/projects", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      router.push("/dashboard");
    } else {
      alert("Failed to delete project");
    }
  }

  if (loading) return <p className="p-6">Loading...</p>;
  if (!project) return <p className="p-6">Project not found</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">{project.name}</h1>
      <p>{project.description || "No description"}</p>

      <div className="space-x-2">
        <Button onClick={() => setEditOpen(true)}>Edit</Button>
        <Button variant="destructive" onClick={handleDelete}>
          Delete
        </Button>
      </div>

      <CreateProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        tenantId={project.tenant_id}
        onSaved={(updated) => setProject(updated)}
      />

      <div className="mt-4 border p-3 rounded">
        <h2 className="font-semibold">Details</h2>
        <p>Project ID: {project.id}</p>
        <p>Tenant ID: {project.tenant_id}</p>
        <p>Created At: {new Date(project.created_at).toLocaleString()}</p>
      </div>

      <Button variant="outline" onClick={() => router.back()}>
        Back
      </Button>
    </div>
  );
}
