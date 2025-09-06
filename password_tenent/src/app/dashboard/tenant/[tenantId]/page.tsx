"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/app/lib/supabase";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface Project {
  id: string;
  name: string;
  description: string;
}

export default function TenantProjects() {
  const params = useParams();
  const tenantId = params.tenantId as string;

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProjects() {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("tenant_id", tenantId);

      if (error) console.error(error);
      else setProjects(data || []);
      setLoading(false);
    }
    fetchProjects();
  }, [tenantId]);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-semibold">
        Projects for Tenant <span className="text-muted-foreground">{tenantId}</span>
      </h1>

      {projects.length === 0 ? (
        <p className="text-muted-foreground">No projects found for this tenant.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id} className="shadow-sm">
              <CardHeader>
                <CardTitle>{p.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p>{p.description}</p>
                
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
