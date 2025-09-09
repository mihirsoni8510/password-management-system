"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  created_at: string;
}

export default function ProjectPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProject() {
      if (!projectId) return;
      try {
        const res = await fetch(`/api/projects/${projectId}`);
        if (!res.ok) throw new Error("Failed to load project");
        const projectData: Project = await res.json();
        setProject(projectData);
      } catch (err) {
        console.error(err);
        alert("Failed to load project");
      } finally {
        setLoading(false);
      }
    }
    fetchProject();
  }, [projectId]);

  if (loading) return <p className="p-6">Loading...</p>;
  if (!project) return <p className="p-6">Project not found</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">{project.name}</h1>
      <p className="text-muted-foreground">{project.description || "No description"}</p>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardFooter>
          <p>Project ID: {project.id}</p>
          <p>Tenant ID: {project.tenant_id}</p>
          <p>Created At: {new Date(project.created_at).toLocaleString()}</p>
        </CardFooter>
      </Card>
      <Button onClick={() => router.back()}>Back</Button>
    </div>
  );
}
