"use client";

import * as React from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { supabase } from "../lib/supabase";

interface Tenant {
  id: string;
  name: string;
}

export function TenantSwitcher() {
  const [tenants, setTenants] = React.useState<Tenant[]>([]);
  const [activeTenant, setActiveTenant] = React.useState<Tenant | null>(null);

  React.useEffect(() => {
    async function fetchTenants() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("tenant_members")
        .select("tenant_id, tenants(name)")
        .eq("user_id", user.id);

      if (error) {
        console.error(error);
        return;
      }

      const mapped =
        data?.map((tm: any) => ({
          id: tm.tenant_id,
          name: tm.tenants.name,
        })) ?? [];

      setTenants(mapped);

      // Restore from localStorage or default
      const stored = localStorage.getItem("activeTenantId");
      if (stored) {
        const found = mapped.find((t) => t.id === stored);
        if (found) {
          setActiveTenant(found);
        }
      } else if (mapped.length > 0) {
        setActiveTenant(mapped[0]);
        localStorage.setItem("activeTenantId", mapped[0].id);
      }
    }

    fetchTenants();
  }, []);

  function handleSwitchTenant(id: string) {
    const selected = tenants.find((t) => t.id === id) || null;
    setActiveTenant(selected);
    if (selected) {
      localStorage.setItem("activeTenantId", selected.id);
      window.location.href = `/dashboard/tenant/${selected.id}`;
    }
  }

  if (!activeTenant) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="flex items-center gap-2 font-medium"
        >
          {activeTenant.name}
          <ChevronDown className="h-4 w-4 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {tenants.map((t) => (
          <DropdownMenuItem
            key={t.id}
            onClick={() => handleSwitchTenant(t.id)}
          >
            {t.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
