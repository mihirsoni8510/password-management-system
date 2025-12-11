"use client";

import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useMyTenants, useTenants } from "@/hooks/useTenants";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/components/providers/session-provider";

// Constants
const AUTH_EXCLUDED_PATHS = ['/set-password', '/invite', '/login'];
const ROLE_SUPER_ADMIN = 'super_admin';
const ROLE_ADMIN = 'admin';

const BREADCRUMB_LABELS = {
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
    if (x in BREADCRUMB_LABELS) filtered.push(x);
  });

  if (filtered.length === 0) return null;

  return (
    <nav className="text-xl text-black-300 mb-2">
      {filtered.map((seg, idx) => {
        const key = seg as keyof typeof BREADCRUMB_LABELS;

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
                {BREADCRUMB_LABELS[key]}
              </Link>
            ) : (
              BREADCRUMB_LABELS[key]
            )}
          </span>
        );
      })}
    </nav>
  );
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user: sessionUser, loading: sessionLoading, isLoggingOut, signOut } = useSession();
  const queryClient = useQueryClient();

  const [tenantId, setTenantId] = useState<string | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [currentUser, setCurrentUser] = useState(sessionUser);
  const [isTenantMenuOpen, setIsTenantMenuOpen] = useState(false);
  const [currentTenantName, setCurrentTenantName] = useState<string>("");
  const [cachedTenants, setCachedTenants] = useState<Array<{ id: string; name: string; role: string }>>([]);

  const loadedUserIdRef = useRef<string | null>(null);
  const tenantMenuRef = useRef<HTMLDivElement | null>(null);

  // Helper: Get current tenant ID
  const getCurrentTenantId = useCallback(() => {
    return selectedTenantId || tenantId;
  }, [selectedTenantId, tenantId]);

  // Helper: Handle logout
  const handleLogout = useCallback(async () => {
    setTenantId(null);
    setUserRole(null);
    queryClient.clear();
    await signOut();
  }, [signOut, queryClient]);

  useEffect(() => {
    setCurrentUser(sessionUser);
  }, [sessionUser])

  // Sync local user state with SessionProvider
  useEffect(() => {
    // Only load if we haven't loaded for this user yet
    if (sessionUser && loadedUserIdRef.current !== sessionUser.id) {
      loadedUserIdRef.current = sessionUser.id;

      // Also load tenant/role data
      const rehydrateFromSession = async () => {
        const { data, error } = await supabase
          .from("tenant_members")
          .select("tenant_id, role")
          .eq("user_id", sessionUser.id);

        if (!error && data && data.length > 0) {
          setTenantId(data[0].tenant_id);
          setUserRole(data[0].role);

          const userRole = data[0].role;

          // Fetch tenants for switcher fallback
          try {
            if (userRole === ROLE_SUPER_ADMIN) {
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
                setCachedTenants(mapped);
              }
            } else {
              const { data: rows } = await supabase
                .from("tenant_members")
                .select("role, tenant:tenants(id, name)")
                .eq("user_id", sessionUser.id);
              if (rows && Array.isArray(rows)) {
                type TenantJoin = { id: string; name: string } | null;
                type Row = { role: string | null; tenant: TenantJoin | TenantJoin[] | null };
                const mapped = rows
                  .map((r: Row) => {
                    const t = Array.isArray(r.tenant) ? r.tenant[0] : r.tenant;
                    if (!t) return null;
                    return { id: t.id as string, name: String(t.name || ""), role: String(r.role || "") };
                  })
                  .filter(Boolean) as Array<{ id: string; name: string; role: string }>;
                setCachedTenants(mapped);
              }
            }
          } catch (error) {
            console.error('Error fetching tenant fallback:', error);
          }
        }
        setIsLoadingData(false);
      };
      rehydrateFromSession();
    } else if (!sessionUser && currentUser) {
      // Session cleared, clear navbar state
      loadedUserIdRef.current = null;

      setTenantId(null);
      setUserRole(null);
    } else if (sessionUser && !sessionLoading) {
      setIsLoadingData(false);
    }
  }, [sessionUser, sessionLoading]);

  const { data: myTenants = [], isLoading: tenantsLoading } = useMyTenants();
  const { data: allTenants = [], isLoading: allTenantsLoading, refetch: refetchAllTenants } = useTenants();

  // Strong type the tenants data returned from useMyTenants
  type MyTenant = {
    id: string;
    name: string;

    role: string;
  };
  // For super_admin, show all tenants; for others, show only their tenants
  const tenants = (userRole === ROLE_SUPER_ADMIN)
    ? (allTenants && allTenants.length > 0
      ? allTenants.map(t => ({ ...t, role: userRole || "" })) as MyTenant[]
      : cachedTenants) as MyTenant[]
    : ((myTenants && myTenants.length > 0) ? myTenants : cachedTenants) as MyTenant[];
  // Merge currently selected tenant from URL if not part of memberships (e.g., super_admin viewing another tenant)
  const displayTenants: MyTenant[] = (() => {
    const base = [...tenants];
    const currentId = getCurrentTenantId();
    if (currentId && !base.some(t => t.id === currentId)) {
      base.push({ id: currentId, name: currentTenantName || "", role: userRole || "" });
    }
    return base;
  })();

  // If we have a current tenant id but tenants list hasn't loaded yet,
  // fetch the current tenant's name so we can show a meaningful label.
  useEffect(() => {
    const currentId = getCurrentTenantId();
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
      } catch (error) {
        console.error('Error fetching current tenant name:', error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getCurrentTenantId, tenants]);

  // Immediately refetch all tenants when super admin is detected
  useEffect(() => {
    if (userRole === ROLE_SUPER_ADMIN && !allTenantsLoading && allTenants.length === 0) {
      refetchAllTenants();
    }
  }, [userRole, allTenants.length, allTenantsLoading, refetchAllTenants]);

  // Consolidated: Close tenant menu on various events
  useEffect(() => {
    // Close on route change
    setIsTenantMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleCloseMenu = (e: Event) => {
      if (e instanceof MouseEvent) {
        // Close on outside click
        const target = e.target as Node | null;
        if (tenantMenuRef.current && target && !tenantMenuRef.current.contains(target)) {
          setIsTenantMenuOpen(false);
        }
      } else if (e instanceof KeyboardEvent) {
        // Close on Escape key
        if (e.key === "Escape") {
          setIsTenantMenuOpen(false);
        }
      }
    };

    const handleBlur = () => setIsTenantMenuOpen(false);
    const handleVisibility = () => {
      if (document.hidden) {
        setIsTenantMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleCloseMenu);
    window.addEventListener("keydown", handleCloseMenu);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("mousedown", handleCloseMenu);
      window.removeEventListener("keydown", handleCloseMenu);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Handle pathname changes for selectedTenantId
  useEffect(() => {
    const pathParts = pathname.split("/");
    const tenantIndex = pathParts.indexOf("dashboard");
    if (tenantIndex !== -1 && pathParts[tenantIndex + 1]) {
      setSelectedTenantId(pathParts[tenantIndex + 1]);
    }
  }, [pathname]);

  // Listen for auth state changes
  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === "SIGNED_OUT") {
        setTenantId(null);
        setUserRole(null);
        queryClient.clear();
        router.refresh();
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [queryClient, router]);


  if (AUTH_EXCLUDED_PATHS.some(path => pathname?.startsWith(path))) {
    return null;
  }

  return (
    <>
      <nav className="flex items-center justify-between bg-gray-900 p-4 text-white relative">
        {!sessionUser || !currentUser || isLoadingData || isLoggingOut ? (
          <div style={{ height: 24, width: '100%' }} />
        ) : (
          <>
            <div className="flex items-center gap-4">
              <Link href="#" className="text-lg font-bold">
                Password System
              </Link>
              {/* Tenant Switcher */}
              {currentUser && (!!tenantId || (!!myTenants && myTenants.length > 0)) && !pathname.includes('/superadmin') && (
                <div className="relative" ref={tenantMenuRef}>
                  <button
                    onClick={() => setIsTenantMenuOpen((v) => !v)}
                    className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600"
                  >
                    {(() => {
                      const currentId = getCurrentTenantId();
                      const current = tenants.find((t) => t.id === currentId);
                      return current?.name + " Tenant" || "Switch Tenant";
                    })()}
                  </button>
                  {isTenantMenuOpen && (
                    <div className="absolute left-0 mt-2 w-56 rounded-md bg-white text-gray-900 shadow-lg ring-1 ring-black/5 z-50">
                      <div className="py-1 max-h-72 overflow-y-auto overflow-x-hidden">
                        {displayTenants.map((t) => (
                          <button
                            key={t.id}
                            className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${getCurrentTenantId() === t.id ? "font-semibold" : ""
                              }`}
                            onClick={() => {
                              setIsTenantMenuOpen(false);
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
              {currentUser ? (
                pathname === "/superadmin" ? (
                  <>
                    <button
                      className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
                      onClick={handleLogout}
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    {userRole === ROLE_ADMIN && (
                      <>
                        <Link
                          href={`/dashboard/${getCurrentTenantId()}`}
                        >
                          Dashboard
                        </Link>
                        {getCurrentTenantId() && (
                          <>
                            <Link
                              href={`/dashboard/${getCurrentTenantId()}/settings`}
                            >
                              Settings
                            </Link>
                            <Link
                              href={`/dashboard/${getCurrentTenantId()}/users`}
                            >
                              Users
                            </Link>
                          </>
                        )}
                      </>
                    )}

                    {userRole === ROLE_SUPER_ADMIN && (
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
                              href={`/dashboard/${selectedTenantId}/settings`}
                            >
                              Settings
                            </Link>
                            <Link
                              href={`/dashboard/${selectedTenantId}/users`}
                            >
                              Users
                            </Link>
                          </>
                        )}

                      </>
                    )}

                    <button
                      className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
                      onClick={handleLogout}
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
      {!isLoadingData && !isLoggingOut && (
        <Breadcrumb tenantId={tenantId} selectedTenantId={selectedTenantId} />
      )}
    </>
  );
}
