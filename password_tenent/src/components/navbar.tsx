// "use client";
// import Link from "next/link";
// import { Button } from "@/components/ui/button";
// import { supabase } from "../lib/supabase";
// import { useEffect, useState } from "react";
// import { User } from "@supabase/supabase-js";
// import { useRouter, usePathname } from "next/navigation";

// export default function Navbar() {
//   const router = useRouter();
//   const pathname = usePathname();
//   const [user, setUser] = useState<User | null>(null);
//   const [role, setRole] = useState<string | null>(null);

//   useEffect(() => {
//     async function getUserAndRole() {
//       const {
//         data: { user },
//       } = await supabase.auth.getUser();
//       setUser(user);

//       if (user) {
//         const { data, error } = await supabase
//           .from("tenant_members")
//           .select("role")
//           .eq("user_id", user.id);

//         if (error) {
//           console.error("Error fetching tenant roles:", error);
//           setRole(null);
//           return;
//         }

//         if (data && Array.isArray(data)) {
//           if (data.some((m) => m.role === "super_admin")) {
//             setRole("super_admin");
//           } else if (data.some((m) => m.role === "admin")) {
//             setRole("admin");
//           } else if (data.length > 0) {
//             setRole(data[0].role);
//           } else {
//             setRole(null);
//           }
//         } else {
//           setRole(null);
//         }
//       }
//     }

//     getUserAndRole();

//     const { data: listener } = supabase.auth.onAuthStateChange(
//       (_event, session) => {
//         const currentUser = session?.user ?? null;
//         setUser(currentUser);

//         if (currentUser) {
//           supabase
//             .from("tenant_members")
//             .select("role")
//             .eq("user_id", currentUser.id)
//             .then(({ data }) => {
//               if (data && Array.isArray(data)) {
//                 if (data.some((m) => m.role === "super_admin")) {
//                   setRole("super_admin");
//                 } else if (data.some((m) => m.role === "admin")) {
//                   setRole("admin");
//                 } else if (data.length > 0) {
//                   setRole(data[0].role);
//                 } else {
//                   setRole(null);
//                 }
//               } else {
//                 setRole(null);
//               }
//             });
//         } else {
//           setRole(null);
//         }
//       }
//     );

//     return () => listener.subscription.unsubscribe();
//   }, []);

//   // remove Home button logic completely
//   const showSettingsButton =
//     (role === "admin" || role === "super_admin") &&
//     (pathname.startsWith("/dashboard") ||
//       pathname.startsWith("/superadmin") ||
//       pathname.startsWith("/projects/"));

//   return (
//     <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
//       <Link href="/" className="text-lg font-bold">
//         Password System
//       </Link>
//       <div className="flex items-center gap-4">
//         {user ? (
//           <>
//             {/* Super Admin → show Projects button, Others → show Dashboard button */}
//             {role === "super_admin" ? (
//               pathname !== "/projects" && (
//                 <Link href="/admin">
//                   <Button variant="outline" className="text-black border-black">
//                     Projects
//                   </Button>
//                 </Link>
//               )
//             ) : (
//               pathname !== "/dashboard" && (
//                 <Link href="/dashboard">
//                   <Button variant="outline" className="text-black border-black">
//                     Dashboard
//                   </Button>
//                 </Link>
//               )
//             )}
//             {showSettingsButton && (
//               <Link href="/settings">
//                 <Button variant="outline" className="text-black border-white">
//                   Settings
//                 </Button>
//               </Link>
//             )}
//             <Button
//               variant="destructive"
//               onClick={async () => {
//                 await supabase.auth.signOut();
//                 router.push("/login");
//               }}
//             >
//               Logout
//             </Button>
//           </>
//         ) : (
//           <Link href="/login">
//             <Button variant="default">Login</Button>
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
import { User } from "@supabase/supabase-js";
import { useRouter, usePathname } from "next/navigation";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    async function getUserAndRole() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);

      if (user) {
        const { data, error } = await supabase
          .from("tenant_members")
          .select("role")
          .eq("user_id", user.id);

        if (error) {
          console.error("Error fetching tenant roles:", error);
          setRole(null);
          return;
        }

        if (data && Array.isArray(data)) {
          if (data.some((m) => m.role === "super_admin")) {
            setRole("super_admin");
          } else if (data.some((m) => m.role === "admin")) {
            setRole("admin");
          } else if (data.length > 0) {
            setRole(data[0].role);
          } else {
            setRole(null);
          }
        } else {
          setRole(null);
        }
      }
    }

    getUserAndRole();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const currentUser = session?.user ?? null;
        setUser(currentUser);

        if (currentUser) {
          supabase
            .from("tenant_members")
            .select("role")
            .eq("user_id", currentUser.id)
            .then(({ data }) => {
              if (data && Array.isArray(data)) {
                if (data.some((m) => m.role === "super_admin")) {
                  setRole("super_admin");
                } else if (data.some((m) => m.role === "admin")) {
                  setRole("admin");
                } else if (data.length > 0) {
                  setRole(data[0].role);
                } else {
                  setRole(null);
                }
              } else {
                setRole(null);
              }
            });
        } else {
          setRole(null);
        }
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const showSettingsLink =
    (role === "admin" || role === "super_admin") &&
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/superadmin") ||
      pathname.startsWith("/projects/"));

  const linkClasses = (path: string) =>
    `hover:text-blue-400 transition ${
      pathname === path ? "text-blue-400 font-semibold" : ""
    }`;

  return (
    <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
      <Link href="/" className="text-lg font-bold">
        Password System
      </Link>

      <div className="flex items-center gap-6">
        {user ? (
          <>
            {/* Dashboard for non-super admins */}
            {role !== "super_admin" && (
              <Link href="/dashboard" className={linkClasses("/dashboard")}>
                Dashboard
              </Link>
            )}

            {/* Admin link only for super_admin */}
            {role === "super_admin" && (
              <Link href="/superadmin" className={linkClasses("/admin")}>
                SuperAdmin
              </Link>
            )}

            {/* ✅ Projects link for both admins and super_admins */}
            {(role === "admin" || role === "super_admin") && (
              <Link href="/projects" className={linkClasses("/projects")}>
                Projects
              </Link>
            )}

            {showSettingsLink && (
              <Link href="/settings" className={linkClasses("/settings")}>
                Settings
              </Link>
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
        ) : (
          <Link href="/login" className={linkClasses("/login")}>
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}
