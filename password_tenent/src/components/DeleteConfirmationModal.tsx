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
  validationString: string;
  onConfirm: () => Promise<void> | void;
  loading?: boolean;
  triggerLabel?: string;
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
      <DialogContent className="sm:max-w-[425px] max-w-[95vw] w-full p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="pt-2 text-sm">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label className="text-sm">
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
              className="w-full"
            />
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-2">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={loading}
            className="w-full sm:w-auto order-2 sm:order-1"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!isDeleteEnabled || loading}
            className={`w-full sm:w-auto order-1 sm:order-2 ${!isDeleteEnabled ? "opacity-50 cursor-not-allowed !text-white" : "!text-white"}`}
          >
            {loading ? <Loading text="Deleting..." className="text-white" /> : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
