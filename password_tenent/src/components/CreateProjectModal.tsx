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
    // Validate start date 
    if (startDate) {
      const selectedDate = new Date(startDate);
      const today = new Date();
      today.setHours(23, 59, 59, 999);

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
      <DialogContent className="sm:max-w-[585px] max-w-[95vw] w-full">
        <DialogHeader className="px-4 sm:px-7">
          <DialogTitle className="text-lg sm:text-xl">{project ? "Edit Project" : "Add Project"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2 px-4 sm:px-7">
          <div className="space-y-2">
            <Label htmlFor="project-name" className="text-sm font-medium">Project Name</Label>
            <Input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter project name"
              disabled={isSaving}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="start-date" className="text-sm font-medium">Start Date</Label>
            <Input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              disabled={isSaving}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="client-name" className="text-sm font-medium">Client Name</Label>
            <Input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Enter client name"
              disabled={isSaving}
              className="w-full"
            />
          </div>
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        </div>
        <DialogFooter className="px-4 sm:px-7 pt-2 flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
            className="w-full sm:w-auto px-6"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="w-full sm:w-auto px-8 bg-blue-600 hover:bg-blue-700 !text-white"
          >
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
