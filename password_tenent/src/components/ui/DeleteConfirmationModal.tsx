"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Loading } from "@/components/ui/loading";

interface DeleteConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmText: string;
  validationString: string; // The specific string user must match (e.g. project name or "delete my credential")
  onConfirm: () => Promise<void> | void;
  loading?: boolean;
  triggerLabel?: string; // Optional label if used as a trigger
}

export function DeleteConfirmationModal({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  validationString,
  onConfirm,
  loading = false,
}: DeleteConfirmationModalProps) {
  const [inputValue, setInputValue] = useState("");
  const isDeleteEnabled = inputValue === validationString;

  const handleClose = () => {
    onOpenChange(false);
    setInputValue("");
  };

  const handleConfirm = async () => {
    if (!isDeleteEnabled || loading) return;
    await onConfirm();
    setInputValue("");
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="pt-2">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>
              To confirm, type <span className="font-bold">&quot;{validationString}&quot;</span>
            </Label>
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={confirmText}
              onKeyDown={(e) => {
                if (e.key === "Enter" && isDeleteEnabled && !loading) {
                  handleConfirm();
                }
              }}
              disabled={loading}
              className="col-span-3"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!isDeleteEnabled || loading}
            className={!isDeleteEnabled ? "opacity-50 cursor-not-allowed" : ""}
          >
            {loading ? <Loading text="Deleting..." className="text-white" /> : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
