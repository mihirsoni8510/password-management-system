"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useCredentials } from "@/hooks/useCredentials";
import { Loader2 } from "lucide-react";
import CreateCredentialModal from "@/components/CreateCredentialModal";
import type { Credential } from "@/types/types";

type Props = {
  params: { id: string }; 
};

export default function CredentialsPage({ params }: Props) {
  const router = useRouter();
  const projectId = params.id;
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  
  const { data: credentials = [], isLoading, error } = useCredentials(projectId);
  
  const handleCredentialCreated = (credential: Credential) => {
    setIsCreateModalOpen(false);
    router.refresh();
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Credentials</h1>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          Add Credential
        </Button>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="ml-2">Loading credentials...</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
          <p className="text-red-700">Error: {error instanceof Error ? error.message : 'Failed to load credentials'}</p>
        </div>
      )}

      {!isLoading && !error && credentials.length === 0 && (
        <div className="text-center p-8 border-2 border-dashed rounded-lg">
          <p className="text-gray-500">No credentials found.</p>
          <Button 
            variant="outline" 
            className="mt-4"
            onClick={() => setIsCreateModalOpen(true)}
          >
            Add your first credential
          </Button>
        </div>
      )}

      {!isLoading && !error && credentials.length > 0 && (
        <div className="space-y-4">
          {credentials.map((cred: Credential) => (
            <div
              key={cred.id}
              className="p-4 border rounded-lg hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => router.push(`/dashboard/${params.id}/projects/credentials/${cred.id}`)}
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-medium">{cred.service_name}</h3>
                  {cred.url && (
                    <p className="text-sm text-gray-500">{cred.url}</p>
                  )}
                </div>
                <span className="text-sm text-gray-400">
                  {/* {new Date(cred.created_at).toLocaleDateString()} */}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateCredentialModal
        open={isCreateModalOpen}
        credential={null}
        onClose={() => setIsCreateModalOpen(false)}
        projectId={projectId}
        onSaved={handleCredentialCreated}
      />
    </div>
  );
}
