"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { supabase } from "../app/lib/supabase";
import { useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";



export default function Navbar() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    async function getUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
    }

    getUser();

    // Listen for auth changes (login/logout)
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);
console.log(user,"asdsadas")
  return (
    <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
      <Link href="/" className="text-lg font-bold">
        Password System
      </Link>

      <div className="flex items-center gap-4">
        {user ? (
          <>
            <Link href="/dashboard">
              <Button variant="outline" className="text-black border-black">
                Dashboard
              </Button>
            </Link>

            <Link href="/settings">
              <Button variant="outline" className="text-black border-white">
                Settings
              </Button>
            </Link>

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
