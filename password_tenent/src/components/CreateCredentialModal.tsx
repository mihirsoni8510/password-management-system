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
import { Credential } from "@/types/types";

interface CreateCredentialsModalProps {
  open: boolean;
  credential: Credential | null;
  projectId: string;
  onClose: () => void;
  onSaved: (credential: Credential) => void;
}

export default function CreateCredentialsModal({
  open,
  credential,
  projectId,
  onClose,
  onSaved,
}: CreateCredentialsModalProps) {
  const [serviceName, setServiceName] = useState("");
  const [url, setUrl] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (credential) {
      setServiceName(credential.service_name);
      setUrl(credential.url || "");
      setEmail(credential.email || "");
      setPassword(credential.password || "");
    } else {
      setServiceName("");
      setUrl("");
      setEmail("");
      setPassword("");
    }
    setError(null);
  }, [credential, open]);

  async function handleSave() {
    if (!serviceName.trim()) {
      setError("Service name is required");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const method = credential?.id ? "PATCH" : "POST";
      const body = credential?.id
        ? JSON.stringify({
            id: credential.id,
            service_name: serviceName,
            url,
            email,
            password,
          })
        : JSON.stringify({
            project_id: projectId,
            service_name: serviceName,
            url,
            email,
            password,
          });

      const res = await fetch(`/api/projects/${projectId}/credentials`, {
        method,
        headers: { "Content-Type": "application/json" },
        body,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save credential");
      }

      const saved: Credential = await res.json();
      onSaved(saved);
      onClose();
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
          <DialogTitle>
            {credential ? "Edit Credential" : "Add Credential"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 mt-2">
          <div>
            <label className="block font-medium mb-1">Service Name</label>
            <input
              type="text"
              className="w-full rounded border px-3 py-2"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              disabled={saving}
            />
          </div>
          <div>
            <label className="block font-medium mb-1">URL</label>
            <input
              type="text"
              className="w-full rounded border px-3 py-2"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={saving}
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Email</label>
            <input
              type="text"
              className="w-full rounded border px-3 py-2"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={saving}
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Password</label>
            <input
              type="password"
              className="w-full rounded border px-3 py-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
