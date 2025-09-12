"use client";

import { useEffect, useState } from "react";

type Credential = {
  id: string;
  service_name: string;
  url?: string | null;
  email?: string | null;
  created_at: string;
};

type Props = {
  params: { id: string }; // project id
};

export default function CredentialsPage({ params }: Props) {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const projectId = params.id;

  useEffect(() => {
    async function fetchCredentials() {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`/api/projects/${projectId}/credentials`);
        if (!res.ok) {
          throw new Error("Failed to fetch credentials");
        }
        const data = await res.json();
        setCredentials(data);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchCredentials();
  }, [projectId]);

  return (
    <div>
      <h1>Credentials for Project {projectId}</h1>

      {/* TODO: Add CreateCredentialModal component and button here */}

      {loading && <p>Loading credentials...</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}

      {!loading && !error && credentials.length === 0 && (
        <p>No credentials found.</p>
      )}

      <ul>
        {credentials.map((cred) => (
          <li key={cred.id} style={{ marginBottom: 12 }}>
            <strong>{cred.service_name}</strong> <br />
            {cred.url && (
              <a href={cred.url} target="_blank" rel="noopener noreferrer">
                {cred.url}
              </a>
            )}
            <br />
            {cred.email && <span>Email: {cred.email}</span>}
            <br />
            Created: {new Date(cred.created_at).toLocaleDateString()}
          </li>
        ))}
      </ul>
    </div>
  );
}
