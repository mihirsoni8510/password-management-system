"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Project } from "@/types/types";

interface CreateProjectModalProps {
  open: boolean;
  project: Project | null; // Full project for edit, null for create
  tenantId: string | null;
  onClose: () => void;
  onSaved: (project: Project, tenantId: string) => void;
}

export default function CreateProjectModal({
  open,
  project,
  tenantId,
  onClose,
  onSaved,
}: CreateProjectModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (project) {
      setName(project.name);
      setDescription(project.description || "");
    } else {
      setName("");
      setDescription("");
    }
    setError(null);
  }, [project, open]);

  async function handleSave() {
    if (!tenantId) {
      setError("Tenant ID is missing.");
      return;
    }
    if (name.trim() === "") {
      setError("Project name is required.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const method = project?.id ? "PATCH" : "POST";
      const body = project?.id
        ? JSON.stringify({ id: project.id, name, description })
        : JSON.stringify({ tenant_id: tenantId, name, description });

      const res = await fetch("/api/projects", {
        method,
        headers: { "Content-Type": "application/json" },
        body,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save project");
      }

      const savedProject = await res.json();
      onSaved(savedProject, tenantId);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Unexpected error");
      }
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {project ? "Edit Project" : "Create Project"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div>
            <label htmlFor="project-name" className="block font-medium mb-1">
              Project Name
            </label>
            <input
              id="project-name"
              type="text"
              className="w-full rounded border px-3 py-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
            />
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block font-medium mb-1"
            >
              Description (optional)
            </label>
            <textarea
              id="project-description"
              className="w-full rounded border px-3 py-2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
              rows={4}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
