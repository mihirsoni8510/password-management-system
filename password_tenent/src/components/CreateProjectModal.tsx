"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreateProjectModalProps } from "@/types/types";
import { useCreateProject, useUpdateProject } from "@/hooks/useProjects";

export default function CreateProjectModal({
  open,
  project,
  tenantId,
  onClose,
  onSaved,
}: CreateProjectModalProps) {
  const { toast } = useToast();
  const router = useRouter();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [clientName, setClientName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (project) {
      setName(project.name || "");
      setStartDate(
        project.start_date ? new Date(project.start_date).toISOString().split('T')[0] : ""
      );
      setClientName(project.client_name || "");
    } else {
      setName("");
      setStartDate("");
      setClientName("");
    }
    setError(null);
  }, [project, open]);

  async function handleSave() {
    if (!name.trim()) {
      setError("Project name is required");
      return;
    }
    if (!tenantId) {
      setError("Tenant is required to create a project");
      return;
    }
    
    // Validate start date - should not be in the future
    if (startDate) {
      const selectedDate = new Date(startDate);
      const today = new Date();
      today.setHours(23, 59, 59, 999); // End of today
      
      if (selectedDate > today) {
        setError("Start date cannot be in the future");
        return;
      }
    }
    
    setIsSaving(true);
    setError(null);

    try {
      const projectData = {
        name: name.trim(),
        start_date: startDate || undefined,
        client_name: clientName.trim() || undefined,
      };

      if (project?.id) {
        // Update existing project
        const updatedProject = await updateProject.mutateAsync({
          id: project.id,
          ...projectData
        });
        
        toast({
          title: "Success",
          description: "Project updated successfully",
        });
        
        onSaved(updatedProject);
      } else {
        // Create new project
        const newProject = await createProject.mutateAsync({
          tenant_id: tenantId,
          ...projectData
        });
        
        toast({
          title: "Success",
          description: "Project created successfully",
        });
        
        onSaved(newProject);
      }
      
      onClose();
      router.refresh();
    } catch (error) {
      console.error("Error saving project:", error);
      setError(error instanceof Error ? error.message : "Failed to save project");
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save project",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? "Edit Project" : "Add Project"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <div>
            <Label htmlFor="project-name">Project Name</Label>
            <Input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter project name"
              disabled={isSaving}
            />
          </div>
          <div>
            <Label htmlFor="start-date">Start Date</Label>
            <Input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              disabled={isSaving}
            />
          </div>
          <div>
            <Label htmlFor="client-name">Client Name</Label>
            <Input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Enter client name"
              disabled={isSaving}
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
