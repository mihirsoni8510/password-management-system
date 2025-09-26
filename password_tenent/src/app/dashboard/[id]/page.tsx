"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Project, Credential, Tenant } from "@/types/types";
import CreateCredentialsModal from "@/components/CreateCredentialModal";
import CreateProjectModal from "@/components/CreateProjectModal";
import { getDashboardData, getProjectDetails } from "@/actions/dashboard";
import { toast } from "sonner";

export default function DashboardItemPage() {
  const { id } = useParams();
  const router = useRouter();
  const [item, setItem] = useState<Tenant | Project | null>(null);
  const [type, setType] = useState<"tenant" | "project" | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [showCredentialModal, setShowCredentialModal] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showProjectModal, setShowProjectModal] = useState(false);

  // Load data based on the current route
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        
        // First try to load as tenant
        const tenantData = await getDashboardData(id as string);
        if (tenantData && !('error' in tenantData)) {
          setItem(tenantData.tenant);
          setType("tenant");
          setProjects(tenantData.projects || []);
          return;
        }
        
        // If not a tenant, try to load as project
        const projectData = await getProjectDetails(id as string);
        if (projectData && !('error' in projectData)) {
          setItem(projectData.project);
          setType("project");
          setSelectedProjectId(projectData.project.id);
          setCredentials(projectData.credentials || []);
          return;
        }
        
        // If we get here, neither tenant nor project was found
        toast.error('Item not found');
        router.push('/dashboard');
        
      } catch (error) {
        console.error('Error loading data:', error);
        toast.error('Failed to load data');
      } finally {
        setLoading(false);
      }
    }
    
    loadData();
  }, [id, router]);

  function handleProjectSaved(project: Project) {
    setProjects((prev) => [...prev, project]);
  }

  if (loading) return <p className="p-6">Loading...</p>;
  if (!item) return <p className="p-6">Not found</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        {type === "tenant" ? "Tenant" : "Project"} Details
      </h1>

      {/* Main details */}
      <div className="space-y-2">
        <p>
          <span className="font-semibold">Name:</span> {item.name}
        </p>
      </div>

      {/* Projects under tenant */}
      {type === "tenant" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Projects</h2>
            <Button onClick={() => setShowProjectModal(true)}>
              + Add Project
            </Button>
          </div>

          <div className="space-y-3">
            {projects.length === 0 ? (
              <p className="text-gray-500">No projects found.</p>
            ) : (
              projects.map((p: Project) => (
                <Card
                  key={p.id}
                  className="w-full bg-gray-50 cursor-pointer hover:shadow-md transition"
                  onClick={() =>
                    router.push(`/dashboard/${item.id}/projects/${p.id}`)
                  }
                >
                  <CardHeader className="flex justify-between items-center">
                    <CardTitle className="text-blue-600">{p.name}</CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-1">
                    {p.client_name && (
                      <p>
                        <span className="font-semibold">Client Name:</span>{" "}
                        {p.client_name}
                      </p>
                    )}
                    {p.start_date && (
                      <p>
                        <span className="font-semibold">Start Date:</span>{" "}
                        {p.start_date}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* Credentials for selected project */}
      {selectedProjectId && (
        <div className="mt-6 space-y-3">
          <h2 className="text-xl font-semibold">Credentials</h2>
          {credentials.length === 0 ? (
            <p className="text-gray-500">
              No credentials found for this project.
            </p>
          ) : (
            <div className="space-y-2">
              {credentials.map((cred) => (
                <Card key={cred.id} className="bg-white">
                  <CardHeader>
                    <CardTitle>{cred.service_name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {cred.email && <p>Email: {cred.email}</p>}
                    {cred.url && <p>URL: {cred.url}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <Button onClick={() => setShowCredentialModal(true)}>
            Add Credential
          </Button>
        </div>
      )}

      {/* ✅ Add Project Modal */}
      {type === "tenant" && (
        <CreateProjectModal
          open={showProjectModal}
          onClose={() => setShowProjectModal(false)}
          project={null}
          tenantId={id as string}
          onSaved={handleProjectSaved}
        />
      )}

      {/* Add Credential Modal */}
      {selectedProjectId && (
        <CreateCredentialsModal
          open={showCredentialModal}
          credential={null}
          projectId={selectedProjectId}
          onClose={() => setShowCredentialModal(false)}
          onSaved={(newCredential) =>
            setCredentials((prev) => [newCredential, ...prev])
          }
        />
      )}
    </div>
  );
}
