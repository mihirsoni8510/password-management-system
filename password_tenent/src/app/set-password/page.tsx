"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

function getTokensFromHash() {
  if (typeof window === "undefined") return {};
  const hash = window.location.hash; 
  const params = new URLSearchParams(hash.replace("#", ""));
  return {
    access_token: params.get("access_token"),
    refresh_token: params.get("refresh_token"),
  };
}

export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true); 
  const [tokenValid, setTokenValid] = useState(false);
  const router = useRouter();

  useEffect(() => {
    async function authenticate() {
      setLoading(true); // show loading during token validation
      const { access_token, refresh_token } = getTokensFromHash();

      if (!access_token || !refresh_token) {
        setTokenValid(false);
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      setTokenValid(!error);
      setLoading(false);
    }
    authenticate();
  }, []);

  // async function handleSetPassword() {
  //   if (!password) return alert("Enter a password");
  //   setLoading(true);

  //   const { data, error } = await supabase.auth.updateUser({ password });
  //   if (!error && data?.user) {
  //     await supabase
  //       .from("tenant_members")
  //       .update({
  //         status: "active",
  //         user_id: data.user.id,
  //       })
  //       .eq("email", data.user.email?.toLowerCase());

  //     alert("Password set successfully!");
  //     router.push("/login");
  //   } else {
  //     alert(error?.message);
  //   }
  //   setLoading(false);
  // }

  async function handleSetPassword() {
  if (!password) return alert("Enter a password");
  setLoading(true);

  const { data, error } = await supabase.auth.updateUser({ password });
  if (!error && data?.user) {
    await supabase
      .from("tenant_members")
      .update({
        status: "active",
        user_id: data.user.id,
      })
      .eq("email", data.user.email?.toLowerCase());

    alert("Password set successfully!");

    // 🔑 log them out so they must log in fresh
    await supabase.auth.signOut();

    router.push("/login");
  } else {
    alert(error?.message);
  }
  setLoading(false);
}


  if (loading) {
    return <div>Loading...</div>; 
  }

  if (!tokenValid) {
    return (
      <div>
        <p>Invalid or expired invite link. Request a new one.</p>
        <button onClick={() => router.push("/login")}>Go to Login</button>
      </div>
    );
  }

  return (
    <div>
      <h1>Set Your Password</h1>
      <input
        type="password"
        placeholder="New password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={loading}
      />
      <button onClick={handleSetPassword} disabled={loading}>
        {loading ? "Saving..." : "Set Password"}
      </button>
    </div>
  );
}
