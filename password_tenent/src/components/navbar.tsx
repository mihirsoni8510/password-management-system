"use client";

import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { User } from "@supabase/supabase-js";

// --- Breadcrumb helper ---
const displayNames = {
  dashboard: "Dashboard",
  settings: "Settings",
  projects: "Projects",
  superadmin: "SuperAdmin",
};

function Breadcrumb({
  tenantId,
  selectedTenantId,
}: {
  tenantId: string | null;
  selectedTenantId: string | null;
}) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  // Hide breadcrumb for auth/invite/superadmin
  if (
    pathname.startsWith("/set-password") ||
    pathname.startsWith("/invite") ||
    pathname.startsWith("/superadmin")
  )
    return null;

  const filtered: string[] = [];
  segments.forEach((x, i) => {
    if (
      (segments[0] === "dashboard" && i === 1 && segments.length > 1) ||
      (segments[0] === "projects" && i === 1 && segments.length > 1)
    )
      return;
    if (x in displayNames) filtered.push(x);
  });

  if (filtered.length === 0) return null;

  return (
    <nav className="text-xl text-black-300 mb-2">
      {filtered.map((seg, idx) => {
        const key = seg as keyof typeof displayNames;

        // build default path
        let href = "/" + filtered.slice(0, idx + 1).join(">");

        // special case: dashboard should point to tenant dashboard
        if (seg === "dashboard") {
          href = `/dashboard/${selectedTenantId || tenantId}`;
        }

        return (
          <span key={seg}>
            {idx !== 0 && <span className="mx-1">/</span>}
            {idx < filtered.length - 1 ? (
              <Link href={href} className="hover:underline">
                {displayNames[key]}
              </Link>
            ) : (
              displayNames[key]
            )}
          </span>
        );
      })}
    </nav>
  );
}

// --- Navbar export ---
export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchUserAndTenant() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);

      if (user) {
        const { data, error } = await supabase
          .from("tenant_members")
          .select("tenant_id, role")
          .eq("user_id", user.id);

        if (!error && data && data.length > 0) {
          setTenantId(data[0].tenant_id);
          setRole(data[0].role);
        }

        const pathParts = pathname.split("/");

        const tenantIndex = pathParts.indexOf("dashboard");
        if (tenantIndex !== -1 && pathParts[tenantIndex + 1]) {
          setSelectedTenantId(pathParts[tenantIndex + 1]);
        }

        const projIndex = pathParts.indexOf("projects");
        if (projIndex !== -1 && pathParts[projIndex + 1]) {
          setProjectId(pathParts[projIndex + 1]);
        }
      }

      setLoading(false); // ✅ finished loading
    }

    fetchUserAndTenant();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, [pathname]);

  // ✅ hide navbar for auth/invite pages
  if (
    pathname?.startsWith("/set-password") ||
    pathname?.startsWith("/invite")
  ) {
    return null;
  }

  // ✅ show nothing while loading user + role
  if (loading) {
    return (
      <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
        <span className="text-sm text-gray-400">Loading...</span>
      </nav>
    );
  }

  return (
    <>
      <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
        <Link href="#" className="text-lg font-bold">
          Password System
        </Link>
        <div className="flex items-center gap-6">
          {user ? (
            pathname === "/superadmin" ? (
              <button
                className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
                onClick={async () => {
                  await supabase.auth.signOut();
                  router.push("/login");
                }}
              >
                Logout
              </button>
            ) : (
              <>
                {role === "admin" && (
                  <>
                    <Link
                      href={`/dashboard/${selectedTenantId || tenantId}`}
                    >
                      Dashboard
                    </Link>
                    {(selectedTenantId || tenantId) && (
                      <Link
                        href={`/dashboard/${selectedTenantId || tenantId}/settings`}
                      >
                        Settings
                      </Link>
                    )}
                  </>
                )}

                {role === "super_admin" && (
                  <>
                    <Link
                      href={
                        selectedTenantId
                          ? `/dashboard/${selectedTenantId}`
                          : "/dashboard"
                      }
                    >
                      Dashboard
                    </Link>
                    {selectedTenantId && (
                      <Link
                        href={`/dashboard/${selectedTenantId}/settings`}
                      >
                        Settings
                      </Link>
                    )}
                    <Link href="/superadmin">SuperAdmin</Link>
                  </>
                )}

                <button
                  className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    router.push("/login");
                  }}
                >
                  Logout
                </button>
              </>
            )
          ) : (
            <Link href="/login">Login</Link>
          )}
        </div>
      </nav>
      <Breadcrumb tenantId={tenantId} selectedTenantId={selectedTenantId} />
    </>
  );
}
