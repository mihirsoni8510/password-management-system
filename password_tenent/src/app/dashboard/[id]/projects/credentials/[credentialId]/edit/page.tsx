"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useCredential, useUpdateCredential } from "@/hooks/useCredentials";
import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const formSchema = z.object({
  service_name: z.string().min(1, "Service name is required"),
  url: z.string().url("Please enter a valid URL").or(z.literal("")),
  email: z.string().email("Please enter a valid email").or(z.literal("")),
  password: z.string().min(1, "Password is required"),
  notes: z.string().optional(),
});

type Props = {
  params: { 
    id: string;
    credentialId: string;
  };
};

export default function EditCredentialPage({ params }: Props) {
  const router = useRouter();
  const { id: projectId, credentialId } = params;
  const { data: credential, isLoading } = useCredential(credentialId);
  const { mutate: updateCredential, isPending } = useUpdateCredential();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      service_name: credential?.service_name || "",
      url: credential?.url || "",
      email: credential?.email || "",
      password: "", // Don't pre-fill password for security
      notes: credential?.notes || "",
    },
  });

  // Update form when credential loads
  React.useEffect(() => {
    if (credential) {
      form.reset({
        service_name: credential.service_name,
        url: credential.url || "",
        email: credential.email || "",
        password: "", // Don't pre-fill password for security
        notes: credential.notes || "",
      });
    }
  }, [credential, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    updateCredential(
      { id: credentialId, ...values },
      {
        onSuccess: () => {
          router.push(`/dashboard/${projectId}/credentials/${credentialId}`);
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading credential...</span>
      </div>
    );
  }

  if (!credential) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <p className="mb-4">Credential not found.</p>
        <Button variant="outline" onClick={() => router.push(`/dashboard/${projectId}/credentials`)}>
          Back to Credentials
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="mb-6">
        <Button 
          variant="ghost" 
          className="mb-2"
          onClick={() => router.push(`/dashboard/${projectId}/credentials/${credentialId}`)}
        >
          ← Back to Credential
        </Button>
        <h1 className="text-2xl font-bold">Edit Credential</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Update Credential Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="service_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Service Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. AWS Console" {...field} />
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
                        placeholder="https://example.com" 
                        type="url"
                        {...field} 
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
                    <FormLabel>Email/Username</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="user@example.com" 
                        type="email"
                        {...field} 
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
                        placeholder="••••••••" 
                        type="password"
                        autoComplete="new-password"
                        {...field} 
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground mt-1">
                      Leave blank to keep current password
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
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Any additional notes about this credential" 
                        className="min-h-[100px]"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end space-x-4 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push(`/dashboard/${projectId}/credentials/${credentialId}`)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update Credential"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
