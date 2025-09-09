// "use client";
// import { useState } from "react";
// import { supabase } from "../lib/supabase";
// import { useRouter } from "next/navigation";

// export default function LoginPage() {
//   const router = useRouter();
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");

//   async function handleLogin() {
//     const { data, error } = await supabase.auth.signInWithPassword({
//       email,
//       password,
//     });

//     if (error) {
//       alert(error.message);
//       return;
//     }

//     // Fetch user's role info (handle multiple rows)
//     const { data: rolesData, error: rolesError } = await supabase
//       .from("tenant_members")
//       .select("role")
//       .eq("user_id", data.user.id);

//     console.log("Logged in user id:", data.user.id);
//     console.log("Roles:", rolesData);

//     if (rolesError) {
//       alert(`Could not get user role: ${rolesError.message}`);
//       return;
//     }

//     if (!rolesData || rolesData.length === 0) {
//       alert("No tenant_members record for this user.");
//       return;
//     }

//     // ✅ Pick the highest role (super_admin > admin > user)
//     const role = rolesData.some((r) => r.role === "super_admin")
//       ? "super_admin"
//       : rolesData.some((r) => r.role === "admin")
//       ? "admin"
//       : "user";

//     if (role === "super_admin") {
//       router.push("/admindashboard");
//     } else {
//       router.push("/dashboard"); // admin + user both land here
//     }
//   }

//   return (
//     <div className="p-6 max-w-md mx-auto">
//       <h1 className="text-xl mb-4">Login</h1>
//       <input
//         type="email"
//         placeholder="Enter email"
//         value={email}
//         onChange={(e) => setEmail(e.target.value)}
//         className="border p-2 w-full mb-2"
//       />
//       <input
//         type="password"
//         placeholder="Enter password"
//         value={password}
//         onChange={(e) => setPassword(e.target.value)}
//         className="border p-2 w-full mb-4"
//       />
//       <button
//         onClick={handleLogin}
//         className="bg-blue-500 text-white p-2 w-full"
//       >
//         Login
//       </button>
//     </div>
//   );
// }


"use client";
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleLogin() {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      alert(error.message);
      return;
    }

    // Fetch user's role info
    const { data: rolesData, error: rolesError } = await supabase
      .from("tenant_members")
      .select("role")
      .eq("user_id", data.user.id);

    if (rolesError) {
      alert(`Could not get user role: ${rolesError.message}`);
      return;
    }

    if (!rolesData || rolesData.length === 0) {
      alert("No tenant_members record for this user.");
      return;
    }

    // ✅ Pick the highest role (super_admin > admin > user)
    const role = rolesData.some((r) => r.role === "super_admin")
      ? "super_admin"
      : rolesData.some((r) => r.role === "admin")
      ? "admin"
      : "user";

    if (role === "super_admin") {
      router.push("/admindashboard");
    } else {
      // ✅ admin + user both land on /dashboard
      router.push("/dashboard");
    }
  }

  return (
    <div className="p-6 max-w-md mx-auto">
      <h1 className="text-xl mb-4">Login</h1>
      <input
        type="email"
        placeholder="Enter email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="border p-2 w-full mb-2"
      />
      <input
        type="password"
        placeholder="Enter password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="border p-2 w-full mb-4"
      />
      <button
        onClick={handleLogin}
        className="bg-blue-500 text-white p-2 w-full"
      >
        Login
      </button>
    </div>
  );
}
