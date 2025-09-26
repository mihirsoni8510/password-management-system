"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Credential } from "@/types/types";
import { useCreateCredential, useUpdateCredential } from "@/hooks/useCredentials";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Loading } from "@/components/ui/loading";

const formSchema = z.object({
  service_name: z.string().min(1, "Service name is required"),
  url: z.string().url("Please enter a valid URL").or(z.literal("")),
  email: z.string().email("Please enter a valid email").or(z.literal("")),
  username: z.string().optional(),
  password: z.string().min(1, "Password is required"),
  notes: z.string().optional(),
});

type CreateCredentialsModalProps = {
  open: boolean;
  credential?: Credential | null;
  projectId: string;
  onClose: () => void;
  onSaved: (credential: Credential) => void;
};

export default function CreateCredentialsModal({
  open,
  credential,
  projectId,
  onClose,
  onSaved,
}: CreateCredentialsModalProps) {
  const router = useRouter();
  const createCredential = useCreateCredential();
  const updateCredential = useUpdateCredential();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      service_name: credential?.service_name || "",
      url: credential?.url || "",
      email: credential?.email || "",
      username: credential?.username || "",
      password: "", // Don't pre-fill password for security
      notes: credential?.notes || "",
    },
  });

  // Reset form when credential changes or modal opens/closes
  useEffect(() => {
    if (open) {
      form.reset({
        service_name: credential?.service_name || "",
        url: credential?.url || "",
        email: credential?.email || "",
        username: credential?.username || "",
        password: "", // Don't pre-fill password for security
        notes: credential?.notes || "",
      });
    }
  }, [open, credential, form]);

  const { mutate: createCred, isPending: isCreating } = useCreateCredential();
  const { mutate: updateCred, isPending: isUpdating } = useUpdateCredential();
  const isSaving = isCreating || isUpdating;

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const credentialData = {
      project_id: projectId,
      ...values,
      // Convert empty strings to null for database
      url: values.url || null,
      email: values.email || null,
      username: values.username || null,
      notes: values.notes || null,
    };

    if (credential) {
      // Update existing credential
      updateCred(
        { id: credential.id, ...credentialData },
        {
          onSuccess: (updatedCredential) => {
            onSaved(updatedCredential);
            toast.success("Credential updated successfully");
            onClose();
          },
          onError: (error) => {
            toast.error(
              error instanceof Error
                ? error.message
                : "Failed to update credential"
            );
          },
        }
      );
    } else {
      // Create new credential
      createCred(credentialData, {
        onSuccess: (newCredential) => {
          onSaved(newCredential);
          toast.success("Credential created successfully");
          onClose();
        },
        onError: (error) => {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to create credential"
          );
        },
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {credential ? "Edit Credential" : "Add New Credential"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="service_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Service Name *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., AWS Console"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>URL (optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="https://"
                      type="url"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="user@example.com"
                      type="email"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username (optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="username"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password *</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground mt-1">
                    {credential ? "Leave blank to keep current password" : ""}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Any additional information about this credential"
                      className="min-h-[100px]"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <Loading text={credential ? "Updating..." : "Creating..."} className="px-4" />
                ) : credential ? (
                  "Update Credential"
                ) : (
                  "Create Credential"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
