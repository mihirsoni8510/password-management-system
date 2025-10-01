"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  // Allow empty string during edit; we'll enforce non-empty on create in onSubmit
  password: z.string().min(1, "Password is required").or(z.literal("")),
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
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      service_name: credential?.service_name || "",
      url: credential?.url || "",
      email: credential?.email || "",
      password: "", 
    },
  });

  // Reset form when credential changes or modal opens/closes
  useEffect(() => {
    if (open) {
      form.reset({
        service_name: credential?.service_name || "",
        url: credential?.url || "",
        email: credential?.email || "",
        password: "",
      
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
    };

    if (credential) {
      // Update existing credential
      const updatePayload: Partial<Credential> & { id: string } & { project_id: string } = {
        id: credential.id,
        project_id: credentialData.project_id,
        service_name: credentialData.service_name,
        url: credentialData.url as string | null,
        email: credentialData.email as string | null,
        password: credentialData.password as string | undefined,
      } as Partial<Credential> & { id: string } & { project_id: string };
      // If password is empty string on edit, do not send it to keep existing password
      if (!values.password) {
        delete updatePayload.password;
      }
      updateCred(
        updatePayload,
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
      if (!values.password) {
        toast.error("Password is required");
        return;
      }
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
                  <FormLabel>Service Name </FormLabel>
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
                  <FormLabel>URL</FormLabel>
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
                  <FormLabel>Email </FormLabel>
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
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password </FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      autoComplete="new-password"
                      {...field}
                      disabled={isSaving}
                    />
                  </FormControl>
                  {credential ? (
                    <p className="text-xs text-muted-foreground mt-1">
                     
                    </p>
                  ) : null}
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
