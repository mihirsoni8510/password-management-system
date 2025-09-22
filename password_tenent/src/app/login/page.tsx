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

    const { data: tenantRow, error: tenantError } = await supabase
      .from("tenant_members")
      .select("tenant_id, role")
      .eq("email", email.toLowerCase())
      .maybeSingle();
    console.log(tenantRow, "tenantRow");
    if (tenantError || !tenantRow) {
      alert("Tenant not found for this email.");
      return;
    }

    const user = data.user;

    if (tenantRow.role === "super_admin") {
      // Super admin, skip activation patch
    } else {
      // Not super admin, activate tenant membership
      const tenantId = tenantRow.tenant_id;
      try {
        const res = await fetch(`/api/tenants/${tenantId}/PATCH`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, user_id: user.id }),
        });
        if (!res.ok) {
          try {
            const errorData = await res.json();
            alert(errorData.error || "Failed to activate tenant membership.");
          } catch {
            alert(
              "Failed to activate tenant membership. No detailed error message."
            );
          }
          return;
        }
      } catch (err) {
        console.error("Activation request failed:", err);
        alert("Activation request failed. Check console for details.");
        return;
      }
    }

    // 🔑 Step 2: Fetch roles after activation
    const { data: rolesData, error: rolesError } = await supabase
      .from("tenant_members")
      .select("role")
      .eq("user_id", user.id);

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
