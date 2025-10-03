"use client";

import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { useMyTenants } from "@/hooks/useTenants";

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
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openTenantMenu, setOpenTenantMenu] = useState(false);
  const { data: myTenants = [], isLoading: tenantsLoading } = useMyTenants();

  // Strong type the tenants data returned from useMyTenants
  type MyTenant = {
    id: string;
    name: string;
    
    role: string;
  };
  const tenants = (myTenants ?? []) as MyTenant[];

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
      <nav className="flex items-center justify-between bg-gray-900 p-4 text-white relative">
        <Link href="#" className="text-lg font-bold">
          Password System
        </Link>
        <div className="flex items-center gap-6">
          {user ? (
            pathname === "/superadmin" ? (
              <>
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

                {/* Tenant Switcher: visible for any role when the user has tenant access */}
                {!tenantsLoading && myTenants && myTenants.length > 0 && (
                  <div className="relative">
                    <button
                      onClick={() => setOpenTenantMenu((v) => !v)}
                      className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600"
                    >
                      {(() => {
                        const currentId = selectedTenantId || tenantId;
                        const current = tenants.find((t) => t.id === currentId);
                        return current ? `Tenant: ${current.name}` : "Switch Tenant";
                      })()}
                    </button>
                    {openTenantMenu && (
                      <div className="absolute right-0 mt-2 w-56 rounded-md bg-white text-gray-900 shadow-lg ring-1 ring-black/5 z-50">
                        <div className="py-1 max-h-72 overflow-auto">
                          {tenants.map((t) => (
                            <button
                              key={t.id}
                              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
                                (selectedTenantId || tenantId) === t.id ? "font-semibold" : ""
                              }`}
                              onClick={() => {
                                setOpenTenantMenu(false);
                                setSelectedTenantId(t.id);
                                router.push(`/dashboard/${t.id}`);
                              }}
                            >
                              <div className="flex flex-col">
                                <span>{t.name}</span>
                                {t.role && (
                                  <span className="text-xs text-gray-500">Role: {t.role}</span>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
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
