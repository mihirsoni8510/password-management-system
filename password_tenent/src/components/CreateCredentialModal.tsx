"use client";

import { useEffect, useCallback, useMemo, memo } from "react";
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
import { CreateCredentialsModalProps, Credential } from "@/types/types";
import { useCreateCredential, useUpdateCredential } from "@/hooks/useCredentials";
import { useForm, Control } from "react-hook-form";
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

// Memoized form schema to prevent recreation on every render
const formSchema = z.object({
  service_name: z.string().min(1, "Service name is required"),
  url: z.string().url("Please enter a valid URL").or(z.literal("")),
  email: z.string().email("Please enter a valid email").or(z.literal("")),
  // Allow empty string during edit; we'll enforce non-empty on create in onSubmit
  password: z.string().min(1, "Password is required").or(z.literal("")),
});

// Memoized form field component for better performance
const MemoizedFormField = memo(({ 
  control, 
  name, 
  label, 
  placeholder, 
  type = "text", 
  disabled,
  helperText 
}: {
  control: Control<z.infer<typeof formSchema>>;
  name: keyof z.infer<typeof formSchema>;
  label: string;
  placeholder: string;
  type?: string;
  disabled: boolean;
  helperText?: string;
}) => (
  <FormField
    control={control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input
            placeholder={placeholder}
            type={type}
            {...field}
            disabled={disabled}
            autoComplete={type === "password" ? "new-password" : undefined}
          />
        </FormControl>
        {helperText && (
          <p className="text-xs text-muted-foreground mt-1">
            {helperText}
          </p>
        )}
        <FormMessage />
      </FormItem>
    )}
  />
));

MemoizedFormField.displayName = 'MemoizedFormField';

const CreateCredentialsModal = memo(({
  open,
  credential,
  projectId,
  onClose,
  onSaved,
}: CreateCredentialsModalProps) => {
  // Memoized default values to prevent form recreation
  const defaultValues = useMemo(() => ({
    service_name: credential?.service_name || "",
    url: credential?.url || "",
    email: credential?.email || "",
    password: "",
  }), [credential]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  // Optimized form reset with memoized values
  useEffect(() => {
    if (open) {
      form.reset(defaultValues);
    }
  }, [open, defaultValues, form]);

  const { mutate: createCred, isPending: isCreating } = useCreateCredential();
  const { mutate: updateCred, isPending: isUpdating } = useUpdateCredential();
  
  // Memoized derived state
  const isSaving = useMemo(() => isCreating || isUpdating, [isCreating, isUpdating]);
  const isEditing = useMemo(() => Boolean(credential), [credential]);
  const modalTitle = useMemo(() => isEditing ? "Edit Credential" : "Add New Credential", [isEditing]);
  const submitButtonText = useMemo(() => isEditing ? "Update Credential" : "Create Credential", [isEditing]);
  const loadingText = useMemo(() => isEditing ? "Updating..." : "Creating...", [isEditing]);

  // Memoized submit handler
  const onSubmit = useCallback((values: z.infer<typeof formSchema>) => {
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
  }, [credential, projectId, createCred, updateCred, onSaved, onClose]);

  // Memoized close handler
  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{modalTitle}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <MemoizedFormField
              control={form.control}
              name="service_name"
              label="Service Name"
              placeholder="e.g., AWS Console"
              disabled={isSaving}
            />

            <MemoizedFormField
              control={form.control}
              name="url"
              label="URL"
              placeholder="https://"
              type="url"
              disabled={isSaving}
            />

            <MemoizedFormField
              control={form.control}
              name="email"
              label="Email"
              placeholder="user@example.com"
              type="email"
              disabled={isSaving}
            />

            <MemoizedFormField
              control={form.control}
              name="password"
              label="Password"
              placeholder="Enter password"
              type="password"
              disabled={isSaving}
              helperText={isEditing ? "Leave empty to keep existing password" : undefined}
            />

            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <Loading text={loadingText} className="px-4" />
                ) : (
                  submitButtonText
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
});

CreateCredentialsModal.displayName = 'CreateCredentialsModal';

export default CreateCredentialsModal;
