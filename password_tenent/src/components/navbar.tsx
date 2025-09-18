




// "use client";

// import Link from "next/link";
// import { supabase } from "../lib/supabase";
// import { useEffect, useState } from "react";
// import { useRouter, usePathname } from "next/navigation";
// import { User } from "@supabase/supabase-js";

// export default function Navbar() {
//   const router = useRouter();
//   const pathname = usePathname();
//   console.log(pathname,'path')
//   const [user, setUser] = useState<User | null>(null);
//   const [tenantId, setTenantId] = useState<string | null>(null);
//   const [projectId, setProjectId] = useState<string | null>(null);
//   // ADD THIS STATE: This should be updated when SuperAdmin selects a tenant
//   const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);

//   useEffect(() => {
//     async function fetchUserAndTenant() {
//       const {
//         data: { user },
//       } = await supabase.auth.getUser();
//       setUser(user);

//       if (user) {
//         const { data, error } = await supabase
//           .from("tenant_members")
//           .select("tenant_id")
//           .eq("user_id", user.id);

//         if (!error && data && data.length > 0) {
//           setTenantId(data[0].tenant_id);
//         }

//         const pathParts = pathname.split("/");
//         const projIndex = pathParts.indexOf("projects");
//         if (projIndex !== -1 && pathParts[projIndex + 1]) {
//           setProjectId(pathParts[projIndex + 1]);
//         }
//       }
//       // Optionally, update selectedTenantId from localStorage/context on load
//       // setSelectedTenantId(localStorage.getItem("selectedTenantId")); // Example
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
//               {/* Use selectedTenantId for dashboard navigation */}
//               <Link
//                 href={
//                   selectedTenantId
//                     ? `/dashboard/${selectedTenantId}`
//                     : "/dashboard"
//                 }
//                 className={linkClasses("/dashboard")}
//               >
//                 Dashboard
//               </Link>

//               <Link href="/superadmin" className={linkClasses("/superadmin")}>
//                 SuperAdmin
//               </Link>
              
//               {tenantId && (
//                 <Link
//                   href={`/dashboard/${tenantId}/settings`}
//                   className={linkClasses(`/dashboard/${tenantId}/settings`)}
//                 >
//                   Settings
//                 </Link>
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
  console.log(pathname, "path");
  const [user, setUser] = useState<User | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);

  // ✅ role state
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    async function fetchUserAndTenant() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);

      if (user) {
        const { data, error } = await supabase
          .from("tenant_members")
          .select("tenant_id, role") // ✅ fetch role too
          .eq("user_id", user.id);

        if (!error && data && data.length > 0) {
          setTenantId(data[0].tenant_id);
          setRole(data[0].role); // ✅ store role
        }

        const pathParts = pathname.split("/");
        const projIndex = pathParts.indexOf("projects");
        if (projIndex !== -1 && pathParts[projIndex + 1]) {
          setProjectId(pathParts[projIndex + 1]);
        }
      }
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
              {/* ✅ Admin sees Dashboard + Settings */}
              {role === "admin" && (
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
                  {tenantId && (
                    <Link
                      href={`/dashboard/${tenantId}/settings`}
                      className={linkClasses(
                        `/dashboard/${tenantId}/settings`
                      )}
                    >
                      Settings
                    </Link>
                  )}
                </>
              )}

              {/* ✅ Super Admin sees Dashboard + Settings + SuperAdmin */}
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
                  {tenantId && (
                    <Link
                      href={`/dashboard/${tenantId}/settings`}
                      className={linkClasses(
                        `/dashboard/${tenantId}/settings`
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
