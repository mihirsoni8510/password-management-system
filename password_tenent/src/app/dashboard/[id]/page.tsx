"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface Tenant {
  id: string;
  name: string;
  description?: string;
  projects?: Project[];
}

interface Project {
  id: string;
  name: string;
  description?: string;
}

export default function DashboardItemPage() {
  const { id } = useParams();
  const router = useRouter();
  const [item, setItem] = useState<Tenant | Project | null>(null);
  const [type, setType] = useState<"tenant" | "project" | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchItem() {
      try {
        // Try tenant first
        let res = await fetch(`/api/tenants/${id}`);
        if (res.ok) {
          const data = await res.json();
          setItem(data);
          setType("tenant");
          return;
        }

        // If not tenant, try project
        res = await fetch(`/api/projects/${id}`);
        if (res.ok) {
          const data = await res.json();
          setItem(data);
          setType("project");
          return;
        }
      } catch (err) {
        console.error("Failed to fetch item", err);
      } finally {
        setLoading(false);
      }
    }
    fetchItem();
  }, [id]);

  if (loading) return <p className="p-6">Loading...</p>;
  if (!item) return <p className="p-6">Not found</p>;

  return (
    <div className="p-6 space-y-6">
      {/* Back Button */}
      <Button variant="outline" onClick={() => router.back()}>
        ← Back
      </Button>

      <h1 className="text-2xl font-bold">
        {type === "tenant" ? "Tenant" : "Project"} Details
      </h1>

      {/* Main details */}
      <div className="space-y-2">
        <p>
          <span className="font-semibold">Name:</span> {item.name}
        </p>
        {"description" in item && item.description && (
          <p>
            <span className="font-semibold">Description:</span>{" "}
            {item.description}
          </p>
        )}
      </div>

      {/* Projects under tenant */}
      {type === "tenant" && (item as Tenant).projects && (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">Projects</h2>
          <ul className="space-y-3">
            {(item as Tenant).projects!.map((p: Project) => (
              <li
                key={p.id}
                className="border p-3 rounded-lg bg-gray-50 space-y-1"
              >
                <p>
                  <span className="font-semibold">Name:</span> {p.name}
                </p>
                {p.description && (
                  <p>
                    <span className="font-semibold">Description:</span>{" "}
                    {p.description}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
