import { getCredential } from "@/actions/credentials";
import type { Credential } from "@/types/types";

type PageProps = {
  params: { id: string; credentialId: string };
};

export default async function CredentialDetailPage({ params }: PageProps) {
  const { credentialId } = params;

  let credential: Credential | null = null;
  try {
    credential = await getCredential(credentialId);
  } catch (e) {
    // Swallow errors to avoid build-time issues; show not found state instead
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-xl font-semibold mb-4">Credential Detail</h1>
      {credential ? (
        <div className="space-y-2 border rounded-md p-4">
          <div>
            <span className="text-sm text-muted-foreground">Service</span>
            <div className="font-medium">{credential.service_name}</div>
          </div>
          {credential.url && (
            <div>
              <span className="text-sm text-muted-foreground">URL</span>
              <div className="font-mono break-all">{credential.url}</div>
            </div>
          )}
          {credential.email && (
            <div>
              <span className="text-sm text-muted-foreground">Email</span>
              <div className="font-mono break-all">{credential.email}</div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-sm text-muted-foreground">Credential not found.</div>
      )}
    </div>
  );
}
