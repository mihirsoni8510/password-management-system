// "use client";
// import { useState } from "react";
// import { supabase } from "../../lib/supabase";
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

//     const { data: rolesData, error: rolesError } = await supabase
//       .from("tenant_members")
//       .select("role")
//       .eq("user_id", data.user.id);

//     if (rolesError) {
//       alert(`Could not get user role: ${rolesError.message}`);
//       return;
//     }

//     if (!rolesData || rolesData.length === 0) {
//       alert("No tenant_members record for this user.");
//       return;
//     }

//     const role = rolesData.some((r) => r.role === "super_admin")
//       ? "super_admin"
//       : rolesData.some((r) => r.role === "admin")
//       ? "admin"
//       : "user";

//     if (role === "super_admin") {
//       router.push("/superadmin");
//     } else {
//       router.push("/dashboard");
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
import { supabase } from "../../lib/supabase";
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

    // --- NEW: Update tenant_members for pending invite ---
    // await fetch("/api/tenants/[id]/PATCH", {
    //   method: "PATCH",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify({ email: data.user.email, user_id: data.user.id }),
    // });

    const userEmail = data.user?.email?.toLowerCase().trim();

const { data: tenantRow, error: tenantError } = await supabase
  .from("tenant_members")
  .select("tenant_id, user_id")
  .eq("email", userEmail) // normalize email
  .maybeSingle();

if (tenantError) {
  console.error("Error fetching tenant row:", tenantError.message);
  return;
}

if (!tenantRow) {
  console.error("No tenant_members row found for this email");
  return;
}

const tenantId = tenantRow.tenant_id;

// Only PATCH if it's still a pending invite
if (!tenantRow.user_id) {
  try {
    const res = await fetch(`/api/tenants/${tenantId}/PATCH`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: data.user.email,
        user_id: data.user.id,
      }),
    });

    const result = await res.json();
    console.log("PATCH request body:", {
      email: data.user.email,
      user_id: data.user.id,
    });
    console.log("PATCH response:", result);

    if (!res.ok) {
      console.error("Failed to update tenant_members:", result.error);
    }
  } catch (err) {
    console.error("Network or fetch error:", err);
  }
}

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

    const role = rolesData.some((r) => r.role === "super_admin")
      ? "super_admin"
      : rolesData.some((r) => r.role === "admin")
      ? "admin"
      : "user";

    if (role === "super_admin") {
      router.push("/superadmin");
    } else {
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
