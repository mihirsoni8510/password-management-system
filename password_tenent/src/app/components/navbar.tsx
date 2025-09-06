"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { supabase } from "../lib/supabase";

export default function Navbar() {
  return (
    <nav className="flex items-center justify-between bg-gray-900 p-4 text-white">
      <Link href="/dashboard" className="text-lg font-bold">
        Password System
      </Link>

      <div className="flex items-center gap-4">
        <Link href="/dashboard">
          <Button variant="outline" className="text-white border-white hover:bg-gray-800">
            Dashboard
          </Button>
        </Link>

        <Link href="/settings">
          <Button variant="outline" className="text-white border-white hover:bg-gray-800">
            Settings
          </Button>
        </Link>

        <Button
          variant="destructive"
          onClick={async () => {
            await supabase.auth.signOut();
            window.location.href = "/";
          }}
        >
          Logout
        </Button>
      </div>
    </nav>
  );
}
