

// "use client";

// import { useState, useEffect } from "react";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
//   DialogFooter,
// } from "@/components/ui/dialog";
// import { Input } from "@/components/ui/input";
// import { Button } from "@/components/ui/button";
// import { CreateTenantModalProps } from "@/types/types";

// export default function CreateTenantModal({
//   open,
//   onClose,
//   onCreated,
//   tenant,
// }: CreateTenantModalProps) {
//   const [tenantName, setTenantName] = useState("");
//   const [adminEmail, setAdminEmail] = useState(""); // ✅ New state for admin
//   const [loading, setLoading] = useState(false);

//   useEffect(() => {
//     setTenantName(tenant?.name || "");
//   }, [tenant]);

//   async function handleSave() {
//     if (!tenantName.trim()) return;
//     setLoading(true);

//     try {
//       const method = tenant?.id ? "PATCH" : "POST";
//       const url = tenant?.id ? `/api/tenants/${tenant.id}` : "/api/tenants";

//       const res = await fetch(url, {
//         method,
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ name: tenantName, adminEmail }), // ✅ Send adminEmail
//       });

//       const data = await res.json();

//       if (!res.ok) throw new Error(data.error || "Failed to save tenant");

//       onCreated(data);
//       setTenantName("");
//       setAdminEmail("");
//       onClose();
//     } catch (err: unknown) {
//       if (err instanceof Error) {
//         console.error(err);
//         alert(err.message);
//       } else {
//         console.error("Unexpected error:", err);
//         alert("Failed to save tenant");
//       }
//     } finally {
//       setLoading(false);
//     }
//   }

//   return (
//     <Dialog open={open} onOpenChange={onClose}>
//       <DialogContent>
//         <DialogHeader>
//           <DialogTitle>
//             {tenant ? "Edit Tenant" : "Create New Tenant"}
//           </DialogTitle>
//         </DialogHeader>

//         <div className="flex flex-col gap-3">
//           <Input
//             type="text"
//             placeholder="Tenant name"
//             value={tenantName}
//             onChange={(e) => setTenantName(e.target.value)}
//           />

//           {/* ✅ New field for Admin email */}
//           {!tenant && (
//             <Input
//               type="email"
//               placeholder="Assign Admin by email (optional)"
//               value={adminEmail}
//               onChange={(e) => setAdminEmail(e.target.value)}
//             />
//           )}
//         </div>

//         <DialogFooter>
//           <Button variant="outline" onClick={onClose}>
//             Cancel
//           </Button>
//           <Button onClick={handleSave} disabled={loading}>
//             {loading
//               ? tenant
//                 ? "Saving..."
//                 : "Creating..."
//               : tenant
//               ? "Save"
//               : "Create"}
//           </Button>
//         </DialogFooter>
//       </DialogContent>
//     </Dialog>
//   );
// }


"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CreateTenantModalProps } from "@/types/types";

export default function CreateTenantModal({
  open,
  onClose,
  onCreated,
  tenant,
}: CreateTenantModalProps) {
  const [tenantName, setTenantName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const hasSubmitted = useRef(false); // prevent double submit

  useEffect(() => {
    setTenantName(tenant?.name || "");
    setAdminEmail(""); // reset admin email when modal opens or tenant changes
    hasSubmitted.current = false; // reset submit tracker
  }, [tenant, open]);

  async function handleSave() {
    if (loading) return; // ignore if already submitting
    
    if (!tenantName.trim()) return alert("Tenant name is required");

    // Prevent double submit manually
    if (hasSubmitted.current) {
      console.warn("Already submitted, ignoring redundant submit");
      return;
    }
    hasSubmitted.current = true;

    setLoading(true);

    try {
      const method = tenant?.id ? "PATCH" : "POST";
      const url = tenant?.id ? `/api/tenants/${tenant.id}` : "/api/tenants";

      console.log(`Starting tenant ${method} request to ${url}`);

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tenantName, adminEmail }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to save tenant");

      console.log("Tenant saved successfully:", data);

      onCreated(data);
      setTenantName("");
      setAdminEmail("");
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        console.error(err);
        alert(err.message);
      } else {
        console.error("Unexpected error:", err);
        alert("Failed to save tenant");
      }
    } finally {
      setLoading(false);
      hasSubmitted.current = false; // allow retry on failure
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tenant ? "Edit Tenant" : "Create New Tenant"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <Input
            type="text"
            placeholder="Tenant name"
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
          />

          {!tenant && (
            <Input
              type="email"
              placeholder="Assign Admin by email (optional)"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? (tenant ? "Saving..." : "Creating...") : tenant ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
