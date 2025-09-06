"use client";
import { useState } from "react";

export default function InviteUser({ params }: { params: { tenantId: string } }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [message, setMessage] = useState("");

  async function handleInvite() {
    const res = await fetch(`/api/tenants/${params.tenantId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });

    const data = await res.json();
    if (res.ok) {
      setMessage(`✅ Invited ${email} as ${role}`);
      setEmail("");
    } else {
      setMessage(`❌ ${data.error}`);
    }
  }

  return (
    <div className="p-6">
      <h1 className="text-xl mb-4">Invite User</h1>
      <input
        className="border p-2 mb-2 block"
        placeholder="User email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <select
        className="border p-2 mb-2 block"
        value={role}
        onChange={(e) => setRole(e.target.value)}
      >
        <option value="user">User</option>
        <option value="manager">Manager</option>
      </select>
      <button onClick={handleInvite} className="bg-blue-600 text-white p-2">
        Send Invite
      </button>
      {message && <p className="mt-2">{message}</p>}
    </div>
  );
}
