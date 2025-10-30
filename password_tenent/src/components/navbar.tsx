"use client";

import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { useMyTenants, useTenants } from "@/hooks/useTenants";
import { useQueryClient } from "@tanstack/react-query";

// --- Breadcrumb helper ---
const displayNames = {
  dashboard: "Dashboard",
  settings: "Settings",
  projects: "Projects",
  users: "Users",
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
  const [projectName, setProjectName] = useState<string | null>(null);

  // Check if we're on a project page: /dashboard/[tenantId]/project/[projectId]
  const isProjectPage = segments.length >= 4 &&
    segments[0] === "dashboard" &&
    segments[2] === "project";

  // Fetch project name if we're on a project page
  useEffect(() => {
    if (isProjectPage && segments[3]) {
      const fetchProjectName = async () => {
        try {
          const { data, error } = await supabase
            .from("projects")
            .select("name")
            .eq("id", segments[3])
            .single();

          if (!error && data) {
            setProjectName(data.name);
          }
        } catch (error) {
          console.error("Error fetching project name:", error);
        }
      };

      fetchProjectName();
    } else {
      setProjectName(null);
    }
  }, [isProjectPage, segments]);

  // Hide breadcrumb for auth/invite/superadmin (after all hooks)
  if (
    pathname.startsWith("/set-password") ||
    pathname.startsWith("/invite") ||
    pathname.startsWith("/superadmin")
  )
    return null;

  // For project pages, show "Dashboard / [Project Name]" or nothing while loading
  if (isProjectPage) {
    if (!projectName) {
      // Don't show anything while loading to prevent the "Projects" flash
      return null;
    }

    return (
      <nav className="text-xl text-black-300 mb-2">
        <Link href={`/dashboard/${selectedTenantId || tenantId}`} className="hover:underline">
          Dashboard
        </Link>
        <span className="mx-1">/</span>
        <span>{projectName}</span>
      </nav>
    );
  }

  const filtered: string[] = [];
  segments.forEach((x, i) => {
    if (
      (segments[0] === "dashboard" && i === 1 && segments.length > 1) ||
      (segments[0] === "project" && i === 1 && segments.length > 1)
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
  const [quickLoad, setQuickLoad] = useState(false);
  const [openTenantMenu, setOpenTenantMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { data: myTenants = [], isLoading: tenantsLoading } = useMyTenants();
  const { data: allTenants = [], isLoading: allTenantsLoading, refetch: refetchAllTenants } = useTenants();
  const queryClient = useQueryClient();
  const [currentTenantName, setCurrentTenantName] = useState<string>("");
  const [fallbackTenants, setFallbackTenants] = useState<Array<{ id: string; name: string; role: string }>>([]);

  // Strong type the tenants data returned from useMyTenants
  type MyTenant = {
    id: string;
    name: string;

    role: string;
  };
  // For super_admin, show all tenants; for others, show only their tenants
  const tenants = (role === "super_admin")
    ? (allTenants && allTenants.length > 0
      ? allTenants.map(t => ({ ...t, role: role || "" })) as MyTenant[]
      : fallbackTenants) as MyTenant[]
    : ((myTenants && myTenants.length > 0) ? myTenants : fallbackTenants) as MyTenant[];
  // Merge currently selected tenant from URL if not part of memberships (e.g., super_admin viewing another tenant)
  const displayTenants: MyTenant[] = (() => {
    const base = [...tenants];
    const currentId = selectedTenantId || tenantId;
    if (currentId && !base.some(t => t.id === currentId)) {
      base.push({ id: currentId, name: currentTenantName || "", role: role || "" });
    }
    return base;
  })();

  // If we have a current tenant id but tenants list hasn't loaded yet,
  // fetch the current tenant's name so we can show a meaningful label.
  useEffect(() => {
    const currentId = selectedTenantId || tenantId;
    if (!currentId) return;

    const existing = tenants.find((t) => t.id === currentId);
    if (existing) {
      setCurrentTenantName(existing.name || "");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("tenants")
          .select("name")
          .eq("id", currentId)
          .maybeSingle<{ name: string }>();
        if (!cancelled && !error && data) {
          setCurrentTenantName(data.name || "");
        }
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedTenantId, tenantId, tenants]);

  // Quick timeout to avoid prolonged loading screen
  useEffect(() => {
    const timeout = setTimeout(() => {
      setQuickLoad(true);
    }, 300); // Show loading for max 300ms

    return () => clearTimeout(timeout);
  }, []);

  // Immediately refetch all tenants when super admin is detected
  useEffect(() => {
    if (role === "super_admin" && !allTenantsLoading && allTenants.length === 0) {
      refetchAllTenants();
    }
  }, [role, allTenants.length, allTenantsLoading, refetchAllTenants]);

  // Close tenant menu when route changes
  useEffect(() => {
    setOpenTenantMenu(false);
  }, [pathname]);

  // Close on outside click
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!menuRef.current) return;
      const target = e.target as Node | null;
      if (target && !menuRef.current.contains(target)) {
        setOpenTenantMenu(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenTenantMenu(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close when switching browser tabs/windows or page visibility changes
  useEffect(() => {
    function onBlur() {
      setOpenTenantMenu(false);
    }
    function onVisibility() {
      if (document.hidden) setOpenTenantMenu(false);
    }
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    async function rehydrate() {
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

          const userRole = data[0].role;

          // Fetch tenants for immediate switcher population (fallback until React Query server action resolves)
          try {
            if (userRole === "super_admin") {
              // For super admin, fetch all tenants immediately
              const { data: allTenantsData } = await supabase
                .from("tenants")
                .select("id, name")
                .order("created_at", { ascending: false });

              if (allTenantsData && Array.isArray(allTenantsData)) {
                const mapped = allTenantsData.map(t => ({
                  id: t.id,
                  name: t.name || "",
                  role: userRole
                }));
                setFallbackTenants(mapped);
              }
            } else {
              // For regular users, fetch only their tenants
              const { data: rows } = await supabase
                .from("tenant_members")
                .select("role, tenant:tenants(id, name)")
                .eq("user_id", user.id);
              if (rows && Array.isArray(rows)) {
                // Strongly type the joined response to avoid 'any'
                type TenantJoin = { id: string; name: string } | null;
                type Row = { role: string | null; tenant: TenantJoin | TenantJoin[] | null };
                const mapped = rows
                  .map((r: Row) => {
                    const t = Array.isArray(r.tenant) ? r.tenant[0] : r.tenant;
                    if (!t) return null;
                    return { id: t.id as string, name: String(t.name || ""), role: String(r.role || "") };
                  })
                  .filter(Boolean) as Array<{ id: string; name: string; role: string }>;
                setFallbackTenants(mapped);
              }
            }
          } catch {
            // ignore
          }
        } else {
          setTenantId(null);
          setRole(null);
        }

        const pathParts = pathname.split("/");
        const tenantIndex = pathParts.indexOf("dashboard");
        if (tenantIndex !== -1 && pathParts[tenantIndex + 1]) {
          setSelectedTenantId(pathParts[tenantIndex + 1]);
        }
      } else {
        setTenantId(null);
        setRole(null);
      }

      setLoading(false);
    }

    // Call rehydrate
    rehydrate();

    // Listen for auth changes and rehydrate immediately on sign-in
    const { data: listener } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        // Only show loading for actual sign-in, not token refresh
        const shouldShowLoading = event === "SIGNED_IN";
        if (shouldShowLoading) {
          setLoading(true);
        }
        await rehydrate();
        // ensure client/server sync and queries updated
        queryClient.invalidateQueries({ queryKey: ["myTenants"] });
        queryClient.invalidateQueries({ queryKey: ["tenants"] });
        router.refresh();
      }
      if (event === "SIGNED_OUT") {
        setUser(null);
        setTenantId(null);
        setRole(null);
        queryClient.clear();
        router.refresh();
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [pathname, queryClient, router]);


  if (
    pathname?.startsWith("/set-password") ||
    pathname?.startsWith("/invite") ||
    pathname?.startsWith("/login")
  ) {
    return null;
  }

  // Remove loading spinner entirely; always render navbar (show minimal/empty state if user is null)

  return (
    <>
      <nav className="flex items-center justify-between bg-gray-900 p-4 text-white relative">
        {/* Only show navbar content when loading is done */}
        {loading ? (
          <div style={{ height: 24, width: '100%' }} />
        ) : (
          <>
            <div className="flex items-center gap-4">
              <Link href="#" className="text-lg font-bold">
                Password System
              </Link>
              {/* Tenant Switcher */}
              {user && (!!tenantId || (!!myTenants && myTenants.length > 0)) && !pathname.includes('/superadmin') && (
                <div className="relative" ref={menuRef}>
                  <button
                    onClick={() => setOpenTenantMenu((v) => !v)}
                    className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600"
                  >
                    {(() => {
                      const currentId = selectedTenantId || tenantId;
                      const current = tenants.find((t) => t.id === currentId);
                      return current?.name + " Tenant" || "Switch Tenant";
                    })()}
                  </button>
                  {openTenantMenu && (
                    <div className="absolute left-0 mt-2 w-56 rounded-md bg-white text-gray-900 shadow-lg ring-1 ring-black/5 z-50">
                      <div className="py-1 max-h-72 overflow-auto">
                        {displayTenants.map((t) => (
                          <button
                            key={t.id}
                            className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${(selectedTenantId || tenantId) === t.id ? "font-semibold" : ""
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
            </div>
            <div className="flex items-center gap-6">
              {user ? (
                pathname === "/superadmin" ? (
                  <>
                    <button
                      className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
                      onClick={() => {

                        setUser(null);
                        setTenantId(null);
                        setRole(null);
                        setLoading(false);
                        queryClient.clear();
                        router.push("/login");
                        supabase.auth.signOut();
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
                          <>
                            <Link
                              href={`/dashboard/${selectedTenantId || tenantId}/users`}
                            >
                              Users
                            </Link>
                            <Link
                              href={`/dashboard/${selectedTenantId || tenantId}/settings`}
                            >
                              Settings
                            </Link>
                          </>
                        )}
                      </>
                    )}

                    {role === "super_admin" && (
                      <>
                        <Link href="/superadmin">SuperAdmin</Link>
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
                          <>
                            <Link
                              href={`/dashboard/${selectedTenantId}/users`}
                            >
                              Users
                            </Link>
                            <Link
                              href={`/dashboard/${selectedTenantId}/settings`}
                            >
                              Settings
                            </Link>
                          </>
                        )}

                      </>
                    )}


                    <button
                      className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
                      onClick={() => {
                        // Immediately clear state and redirect
                        setUser(null);
                        setTenantId(null);
                        setRole(null);
                        setLoading(false);
                        queryClient.clear();
                        // Use router.push for navigation
                        router.push("/login");
                        // Sign out in background
                        supabase.auth.signOut();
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
          </>
        )}
      </nav>
      {!loading && (
        <Breadcrumb tenantId={tenantId} selectedTenantId={selectedTenantId} />
      )}
    </>
  );
}
