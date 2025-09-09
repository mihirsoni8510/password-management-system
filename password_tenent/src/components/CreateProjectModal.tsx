"use client";
import { useEffect, useState } from "react";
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
  project: Project | null;
  tenantId: string | null;
  onClose: () => void;
  onSaved: (project: Project) => void;
}

export default function CreateProjectModal({
  open,
  project,
  tenantId,
  onClose,
  onSaved,
}: CreateProjectModalProps) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("")
  const [clientName, setClientName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (project) {
      setName(project.name || "");
      setStartDate(
        project.start_date
          ? project.start_date.toString().substring(0, 10) // expects 'YYYY-MM-DD'
          : ""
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
    setSaving(true);
    setError(null);

    try {
      const method = project?.id ? "PATCH" : "POST";
      const payload = project?.id
        ? {
            id: project.id,
            name: name.trim(),
            start_date: startDate || null, 
            client_name: clientName.trim() || null,
          }
        : {
            tenant_id: tenantId,
            name: name.trim(),
            start_date: startDate || null,
            client_name: clientName.trim() || null,
          };
          console.log(payload,'payload')
      const res = await fetch("/api/projects", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save project");
      }
      const saved = await res.json();
      onSaved(saved);
      onClose();
      console.log(saved,'savesave')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setSaving(false);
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
            <label className="block font-medium mb-1">Project Name</label>
            <input
              type="text"
              className="w-full rounded border px-3 py-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Start Date</label>
            <input
              type="date"
              className="w-full rounded border px-3 py-2"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={saving}
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Client Name</label>
            <input
              type="text"
              className="w-full rounded border px-3 py-2"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              disabled={saving}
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
