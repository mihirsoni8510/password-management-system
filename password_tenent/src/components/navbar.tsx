// "use client";

// import Link from "next/link";
// import { supabase } from "../lib/supabase";
// import { useEffect, useState } from "react";
// import { useRouter, usePathname } from "next/navigation";
// import { User } from "@supabase/supabase-js";

// export default function Navbar() {
//   const router = useRouter();
//   const pathname = usePathname();
//   const [user, setUser] = useState<User | null>(null);
//   const [tenantId, setTenantId] = useState<string | null>(null);
//   const [projectId, setProjectId] = useState<string | null>(null);
//   const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);

//   // ✅ role state
//   const [role, setRole] = useState<string | null>(null);

//   useEffect(() => {
//     async function fetchUserAndTenant() {
//       const {
//         data: { user },
//       } = await supabase.auth.getUser();
//       setUser(user);

//       if (user) {
//         const { data, error } = await supabase
//           .from("tenant_members")
//           .select("tenant_id, role") // ✅ fetch role too
//           .eq("user_id", user.id);

//         if (!error && data && data.length > 0) {
//           setTenantId(data[0].tenant_id);
//           setRole(data[0].role); // ✅ store role
//         }

//         const pathParts = pathname.split("/");

//         // ✅ extract tenantId from URL
//         const tenantIndex = pathParts.indexOf("dashboard");
//         if (tenantIndex !== -1 && pathParts[tenantIndex + 1]) {
//           setSelectedTenantId(pathParts[tenantIndex + 1]);
//         }

//         // ✅ keep your projectId extraction
//         const projIndex = pathParts.indexOf("projects");
//         if (projIndex !== -1 && pathParts[projIndex + 1]) {
//           setProjectId(pathParts[projIndex + 1]);
//         }
//       }
//     }

//     fetchUserAndTenant();

//     const { data: listener } = supabase.auth.onAuthStateChange(
//       (_event, session) => {
//         setUser(session?.user ?? null);
//       }
//     );

//     return () => listener.subscription.unsubscribe();
//   }, [pathname]);

//   const linkClasses = (path: string) =>
//     `hover:text-blue-400 transition ${
//       pathname.startsWith(path) ? "text-blue-400 font-semibold" : ""
//     }`;

//   // ✅ hide navbar for auth/invite pages
//   if (
  
//     pathname?.startsWith("/set-password") ||
//     pathname?.startsWith("/invite")
//   ) {
//     return null;
//   }

//   return (
//     <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
//       <Link href="/" className="text-lg font-bold">
//         Password System
//       </Link>

//       <div className="flex items-center gap-6">
//         {user ? (
//           pathname === "/superadmin" ? (
//             <button
//               className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
//               onClick={async () => {
//                 await supabase.auth.signOut();
//                 router.push("/login");
//               }}
//             >
//               Logout
//             </button>
//           ) : (
//             <>
//               {/* ✅ Admin sees Dashboard + Settings */}
//               {role === "admin" && (
//                 <>
//                   <Link
//                     href="/dashboard" // ✅ Always go to /dashboard
//                     className={linkClasses("/dashboard")}
//                   >
//                     Dashboard
//                   </Link>
//                   {(selectedTenantId || tenantId) && (
//                     <Link
//                       href={`/dashboard/${
//                         selectedTenantId || tenantId
//                       }/settings`}
//                       className={linkClasses(
//                         `/dashboard/${selectedTenantId || tenantId}/settings`
//                       )}
//                     >
//                       Settings
//                     </Link>
//                   )}
//                 </>
//               )}

//               {/* ✅ Super Admin sees Dashboard + Settings + SuperAdmin */}
//               {role === "super_admin" && (
//                 <>
//                   <Link
//                     href={
//                       selectedTenantId
//                         ? `/dashboard/${selectedTenantId}`
//                         : "/dashboard"
//                     }
//                     className={linkClasses("/dashboard")}
//                   >
//                     Dashboard
//                   </Link>
//                   {selectedTenantId && (
//                     <Link
//                       href={`/dashboard/${selectedTenantId}/settings`}
//                       className={linkClasses(
//                         `/dashboard/${selectedTenantId}/settings`
//                       )}
//                     >
//                       Settings
//                     </Link>
//                   )}
//                   <Link
//                     href="/superadmin"
//                     className={linkClasses("/superadmin")}
//                   >
//                     SuperAdmin
//                   </Link>
//                 </>
//               )}

//               <button
//                 className="ml-4 rounded bg-red-500 px-3 py-1 text-sm hover:bg-red-600"
//                 onClick={async () => {
//                   await supabase.auth.signOut();
//                   router.push("/login");
//                 }}
//               >
//                 Logout
//               </button>
//             </>
//           )
//         ) : (
//           <Link href="/login" className={linkClasses("/login")}>
//             Login
//           </Link>
//         )}
//       </div>
//     </nav>
//   );
// }

"use client";

import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { User } from "@supabase/supabase-js";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);

  const [role, setRole] = useState<string | null>(null);

  // ✅ loading state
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

  const linkClasses = (path: string) =>
    `hover:text-blue-400 transition ${
      pathname.startsWith(path) ? "text-blue-400 font-semibold" : ""
    }`;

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
    <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
      <Link href="/" className="text-lg font-bold">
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
                    href="/dashboard"
                    className={linkClasses("/dashboard")}
                  >
                    Dashboard
                  </Link>
                  {(selectedTenantId || tenantId) && (
                    <Link
                      href={`/dashboard/${
                        selectedTenantId || tenantId
                      }/settings`}
                      className={linkClasses(
                        `/dashboard/${selectedTenantId || tenantId}/settings`
                      )}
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
                    className={linkClasses("/dashboard")}
                  >
                    Dashboard
                  </Link>
                  {selectedTenantId && (
                    <Link
                      href={`/dashboard/${selectedTenantId}/settings`}
                      className={linkClasses(
                        `/dashboard/${selectedTenantId}/settings`
                      )}
                    >
                      Settings
                    </Link>
                  )}
                  <Link
                    href="/superadmin"
                    className={linkClasses("/superadmin")}
                  >
                    SuperAdmin
                  </Link>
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
          <Link href="/login" className={linkClasses("/login")}>
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}
