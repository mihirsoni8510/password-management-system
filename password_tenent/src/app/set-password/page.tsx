"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

function getTokensFromHash() {
  if (typeof window === "undefined") return {};
  const hash = window.location.hash; // e.g. "#access_token=ey...&refresh_token=xyz"
  const params = new URLSearchParams(hash.replace('#', ''));
  return {
    access_token: params.get("access_token"),
    refresh_token: params.get("refresh_token"),
  };
}

export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [tokenValid, setTokenValid] = useState(false);
  const router = useRouter();

  useEffect(() => {
    async function authenticate() {
      const { access_token, refresh_token } = getTokensFromHash();
      console.log(access_token, 'access_tokenaccess_token');
      if (!access_token || !refresh_token) {
        setTokenValid(false);
        return;
      }
      const { error } = await supabase.auth.setSession({ access_token, refresh_token });
      console.log(error, 'errororor');
      setTokenValid(!error);
    }
    authenticate();
  }, []);


async function handleSetPassword() {
  if (!password) return alert("Enter a password");
  setLoading(true);

  const { data, error } = await supabase.auth.updateUser({ password });
  if (!error && data?.user) {
    // Update tenant_members record: set status active and user_id linking to current user
   await supabase.from("tenant_members")
  .update({ 
    status: "active", 
    user_id: data.user.id 
  })
  .eq("email", data.user.email?.toLowerCase()); // compare lowercase email


    alert("Password set successfully!");
    router.push("/login");
  } else {
    alert(error?.message);
  }
  setLoading(false);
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
      />
      <button onClick={handleSetPassword} disabled={loading}>
        {loading ? "Saving..." : "Set Password"}
      </button>
    </div>
  );
}
