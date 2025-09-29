"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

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
      setLoading(true);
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
        .eq("email", data.user.email?.toLowerCase())
        .is("user_id", null); // only link if not already linked

      alert("Password set successfully!");
      await supabase.auth.signOut();
      router.push("/login");
    } else {
      alert(error?.message);
    }

    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-500 text-lg">Loading...</p>
      </div>
    );
  }

  if (!tokenValid) {
    return (
      <div className="flex items-center justify-center h-screen px-4">
        <div className="bg-white shadow-md rounded-lg p-8 max-w-md w-full text-center">
          <h2 className="text-xl font-semibold mb-4 text-red-600">
            Invalid or expired invite link
          </h2>
          <p className="mb-6 text-gray-600">
            Please request a new invite link or contact your administrator.
          </p>
          <Button onClick={() => router.push("/login")} className="w-full">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-screen px-4">
      <div className="bg-white shadow-md rounded-lg p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6 text-center">
          Set Your Password
        </h1>
        <input
          type="password"
          placeholder="Enter new password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
          className="w-full border rounded-md px-4 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
        <Button
          onClick={handleSetPassword}
          className="w-full"
          disabled={loading}
        >
          {loading ? "Saving..." : "Set Password"}
        </Button>
      </div>
    </div>
  );
}
