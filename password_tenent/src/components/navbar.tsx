"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { supabase } from "../app/lib/supabase";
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
          .from('tenant_members')
          .select('role')
          .eq('user_id', user.id)
          .single();

        if (data?.role) {
          setRole(data.role);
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
        // re-fetch role if user changes
        if (currentUser) {
          supabase
            .from('tenant_members')
            .select('role')
            .eq('user_id', currentUser.id)
            .single()
            .then(({ data }) => setRole(data?.role || null));
        } else {
          setRole(null);
        }
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  // Condition: Show Home if role = SUPER_ADMIN and page is dashboard or settings
  const showHomeButton =
    role?.toLowerCase() === "super_admin" &&
    (pathname === "/dashboard" || pathname === "/settings");

  // Condition: Show Settings button on dashboard or superadmin route (adjust as needed)
  const showSettingsButton =
    pathname === "/superadmin" || pathname === "/dashboard";

  return (
    <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
      <Link href="#" className="text-lg font-bold">
        Password System
      </Link>

      <div className="flex items-center gap-4">
        {user ? (
          <>
            {showHomeButton && (
              <Link href="/admin">
                <Button variant="outline" className="text-black border-black">
                  Home
                </Button>
              </Link>
            )}

            <Link href="/dashboard">
              <Button variant="outline" className="text-black border-black">
                Dashboard
              </Button>
            </Link>

            {showSettingsButton && (
              <Link href="/settings">
                <Button variant="outline" className="text-black border-white">
                  Settings
                </Button>
              </Link>
            )}

            <Button
              variant="destructive"
              onClick={async () => {
                await supabase.auth.signOut();
                router.push("/login");
              }}
            >
              Logout
            </Button>
          </>
        ) : (
          <Link href="/login">
            <Button variant="default">Login</Button>
          </Link>
        )}
      </div>
    </nav>
  );
}
