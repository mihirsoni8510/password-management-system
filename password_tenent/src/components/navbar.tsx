"use client";

import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useMyTenants, useTenants } from "@/hooks/useTenants";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/components/providers/session-provider";
import { Menu, X, ChevronDown, ChevronUp } from "lucide-react";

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

  if (isProjectPage) {
    if (!projectName) {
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
    <nav className="text-lg sm:text-xl text-black-300 mb-2 px-4 sm:px-0">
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileTenantDropdownOpen, setIsMobileTenantDropdownOpen] = useState(false);
  const [currentTenantName, setCurrentTenantName] = useState<string>("");
  const [cachedTenants, setCachedTenants] = useState<Array<{ id: string; name: string; role: string }>>([]);

  const loadedUserIdRef = useRef<string | null>(null);
  const tenantMenuRef = useRef<HTMLDivElement | null>(null);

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
      loadedUserIdRef.current = null;

      setTenantId(null);
      setUserRole(null);
    } else if (sessionUser && !sessionLoading) {
      setIsLoadingData(false);
    }
  }, [sessionUser, sessionLoading]);

  const { data: myTenants = [], isLoading: tenantsLoading } = useMyTenants(sessionUser?.id);
  const { data: allTenants = [], isLoading: allTenantsLoading, refetch: refetchAllTenants } = useTenants();

  // Strong type the tenants data returned from useMyTenants
  type MyTenant = {
    id: string;
    name: string;
    role: string;
  };

  const tenants = (userRole === ROLE_SUPER_ADMIN)
    ? (allTenants && allTenants.length > 0
      ? allTenants.map(t => ({ ...t, role: userRole || "" })) as MyTenant[]
      : cachedTenants) as MyTenant[]
    : ((myTenants && myTenants.length > 0) ? myTenants : cachedTenants) as MyTenant[];
  const displayTenants: MyTenant[] = (() => {
    const base = [...tenants];
    const currentId = getCurrentTenantId();
    if (currentId && !base.some(t => t.id === currentId)) {
      base.push({ id: currentId, name: currentTenantName || "", role: userRole || "" });
    }
    return base;
  })();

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
        const target = e.target as Node | null;
        if (tenantMenuRef.current && target && !tenantMenuRef.current.contains(target)) {
          setIsTenantMenuOpen(false);
        }
      } else if (e instanceof KeyboardEvent) {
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
      <nav className="bg-gray-900 p-4 text-white relative z-50">
        {!sessionUser || !currentUser || isLoadingData || isLoggingOut ? (
          <div style={{ height: 24, width: '100%' }} />
        ) : (
          <div className="container mx-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Link href="#" className="text-lg font-bold whitespace-nowrap">
                  Password System
                </Link>
                {/* Desktop Tenant Switcher */}
                {currentUser && (!!tenantId || (!!myTenants && myTenants.length > 0)) && !pathname.includes('/superadmin') && (
                  <div className="relative hidden md:block" ref={tenantMenuRef}>
                    <button
                      onClick={() => setIsTenantMenuOpen((v) => !v)}
                      className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600"
                    >
                      {(() => {
                        const currentId = getCurrentTenantId();
                        const current = tenants.find((t) => t.id === currentId);
                        return (current?.name || "Switch") + " Tenant";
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

              {/* Mobile Menu Button */}
              <div className="md:hidden">
                <button
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="p-2 text-gray-400 hover:text-white"
                >
                  {isMobileMenuOpen ? (
                    <X className="h-6 w-6" />
                  ) : (
                    <Menu className="h-6 w-6" />
                  )}
                </button>
              </div>

              {/* Desktop Navigation */}
              <div className="hidden md:flex items-center gap-6">
                {currentUser && (
                  pathname === "/superadmin" ? (
                    <button
                      className="rounded bg-red-500 px-3 py-1 text-sm font-bold hover:bg-red-600"
                      onClick={handleLogout}
                    >
                      Logout
                    </button>
                  ) : (
                    <>
                      {userRole === ROLE_ADMIN && (
                        <>
                          <Link href={`/dashboard/${getCurrentTenantId()}`} className="hover:text-gray-300">
                            Dashboard
                          </Link>
                          {getCurrentTenantId() && (
                            <>
                              <Link href={`/dashboard/${getCurrentTenantId()}/settings`} className="hover:text-gray-300">
                                Settings
                              </Link>
                              <Link href={`/dashboard/${getCurrentTenantId()}/users`} className="hover:text-gray-300">
                                Users
                              </Link>
                            </>
                          )}
                        </>
                      )}

                      {userRole === ROLE_SUPER_ADMIN && (
                        <>
                          <Link href="/superadmin" className="hover:text-gray-300">SuperAdmin</Link>
                          <Link
                            href={
                              selectedTenantId
                                ? `/dashboard/${selectedTenantId}`
                                : "/dashboard"
                            }
                            className="hover:text-gray-300"
                          >
                            Dashboard
                          </Link>
                          {selectedTenantId && (
                            <>
                              <Link href={`/dashboard/${selectedTenantId}/settings`} className="hover:text-gray-300">
                                Settings
                              </Link>
                              <Link href={`/dashboard/${selectedTenantId}/users`} className="hover:text-gray-300">
                                Users
                              </Link>
                            </>
                          )}
                        </>
                      )}
                      <button
                        className="ml-4 rounded bg-red-500 px-3 py-1 text-sm font-bold hover:bg-red-600"
                        onClick={handleLogout}
                      >
                        Logout
                      </button>
                    </>
                  )
                )}
                {!currentUser && !isLoadingData && (
                  <Link href="/login" className="hover:text-gray-300">Login</Link>
                )}
              </div>
            </div>

            {/* Mobile Navigation Menu */}
            {isMobileMenuOpen && (
              <div className="md:hidden pt-4 pb-2 border-t border-gray-700 mt-4 space-y-4">
                {/* Mobile Tenant Switcher (Dropdown) */}
                {currentUser && (!!tenantId || (!!myTenants && myTenants.length > 0)) && !pathname.includes('/superadmin') && (
                  <div className="px-2">
                    <button
                      onClick={() => setIsMobileTenantDropdownOpen(!isMobileTenantDropdownOpen)}
                      className="flex items-center justify-between w-full px-3 py-2 text-sm font-semibold text-gray-300 bg-gray-800 rounded-md"
                    >
                      <span>
                        {(() => {
                          const currentId = getCurrentTenantId();
                          const current = tenants.find((t) => t.id === currentId);
                          return (current?.name || "Switch") + " Tenant";
                        })()}
                      </span>
                      {isMobileTenantDropdownOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>

                    {isMobileTenantDropdownOpen && (
                      <div className="mt-2 space-y-1 bg-gray-800 rounded-md overflow-hidden p-1 shadow-inner">
                        {displayTenants.map((t) => (
                          <button
                            key={t.id}
                            className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${getCurrentTenantId() === t.id
                              ? "bg-gray-700 text-white font-semibold"
                              : "text-gray-400 hover:bg-gray-700 hover:text-white"
                              }`}
                            onClick={() => {
                              setSelectedTenantId(t.id);
                              setIsMobileTenantDropdownOpen(false);
                              setIsMobileMenuOpen(false);
                              router.push(`/dashboard/${t.id}`);
                            }}
                          >
                            <div className="flex flex-col">
                              <span>{t.name}</span>
                              {t.role && (
                                <span className="text-xs opacity-60">Role: {t.role}</span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Mobile Links */}
                <div className="px-2 space-y-1">
                  {currentUser && (
                    pathname === "/superadmin" ? null : (
                      <>
                        {userRole === ROLE_ADMIN && (
                          <>
                            <Link
                              href={`/dashboard/${getCurrentTenantId()}`}
                              className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                              onClick={() => setIsMobileMenuOpen(false)}
                            >
                              Dashboard
                            </Link>
                            {getCurrentTenantId() && (
                              <>
                                <Link
                                  href={`/dashboard/${getCurrentTenantId()}/settings`}
                                  className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                                  onClick={() => setIsMobileMenuOpen(false)}
                                >
                                  Settings
                                </Link>
                                <Link
                                  href={`/dashboard/${getCurrentTenantId()}/users`}
                                  className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                                  onClick={() => setIsMobileMenuOpen(false)}
                                >
                                  Users
                                </Link>
                              </>
                            )}
                          </>
                        )}

                        {userRole === ROLE_SUPER_ADMIN && (
                          <>
                            <Link
                              href="/superadmin"
                              className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                              onClick={() => setIsMobileMenuOpen(false)}
                            >
                              SuperAdmin
                            </Link>
                            <Link
                              href={selectedTenantId ? `/dashboard/${selectedTenantId}` : "/dashboard"}
                              className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                              onClick={() => setIsMobileMenuOpen(false)}
                            >
                              Dashboard
                            </Link>
                            {selectedTenantId && (
                              <>
                                <Link
                                  href={`/dashboard/${selectedTenantId}/settings`}
                                  className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                                  onClick={() => setIsMobileMenuOpen(false)}
                                >
                                  Settings
                                </Link>
                                <Link
                                  href={`/dashboard/${selectedTenantId}/users`}
                                  className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                                  onClick={() => setIsMobileMenuOpen(false)}
                                >
                                  Users
                                </Link>
                              </>
                            )}
                          </>
                        )}
                      </>
                    )
                  )}

                  {currentUser && (
                    <button
                      className="w-full text-left px-3 py-2 mt-4 rounded-md text-base font-medium bg-red-500 text-white hover:bg-red-600"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        handleLogout();
                      }}
                    >
                      Logout
                    </button>
                  )}

                  {!currentUser && !isLoadingData && (
                    <Link
                      href="/login"
                      className="block px-3 py-2 rounded-md text-base font-medium text-gray-400 hover:text-white hover:bg-gray-800"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Login
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </nav>
      <div className="px-4">
        {!isLoadingData && !isLoggingOut && (
          <Breadcrumb tenantId={tenantId} selectedTenantId={selectedTenantId} />
        )}
      </div>
    </>
  );
}
