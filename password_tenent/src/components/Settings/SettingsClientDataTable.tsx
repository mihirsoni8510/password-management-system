"use client";
import { useState, useEffect, useCallback, memo, JSX } from "react";
import { supabase } from "@/lib/supabase";
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { TenantUser, UserRowProps } from "@/types/types";

// Memoized UserRow component to prevent unnecessary re-renders
const UserRow = memo(({ user, currentUserId, isSuperAdmin, deletingId, onDeleteUser, onRemovePending }: UserRowProps) => {
    const isSelf = currentUserId !== null && currentUserId === user.user_id;
    const targetRole = (user.role || "").toLowerCase();
    const hasUserId = typeof user.user_id === 'string';
    const isPending = (user.status || '').toLowerCase() === 'pending';

    return (
        <tr key={`${user.user_id ?? 'pending'}:${user.email}:${user.role || ''}`}>
            <td className="p-2 border text-left">{user.email}</td>
            <td className="p-2 border text-center capitalize">{user.role}</td>
            <td className="p-2 border text-center">
                <span className={`capitalize px-2 py-1 rounded text-xs font-medium inline-block ${(user.status || '').toLowerCase() === 'active'
                    ? 'bg-green-100 text-green-800'
                    : (user.status || '').toLowerCase() === 'pending'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                    {user.status || "Unknown"}
                </span>
            </td>
            <td className="p-2 border text-center">{user.projects || "—"}</td>
            <td className="p-2 border text-center">
                {(() => {
                    const actions: JSX.Element[] = [];

                    const isSuperAdminUser = isSuperAdmin;

                    if (hasUserId && !isSelf && (targetRole === 'user' || (targetRole === 'admin' && (isSuperAdminUser || (!isSuperAdminUser && targetRole === 'admin'))))) {
                        const uid = user.user_id as string;
                        actions.push(
                            <Button
                                key="remove"
                                variant="destructive"
                                size="sm"
                                onClick={() => onDeleteUser(uid)}
                                disabled={deletingId === uid}
                                className="mx-1"
                            >
                                {deletingId === uid ? 'Removing...' : 'Remove'}
                            </Button>
                        );
                    }
                    // Allow removing pending invites (both admin and user, no user_id yet)
                    if (!hasUserId && isPending) {
                        const deletingKey = `pending:${user.email}`;
                        actions.push(
                            <Button
                                key="remove-pending"
                                variant="destructive"
                                size="sm"
                                onClick={() => onRemovePending(user.email)}
                                disabled={deletingId === deletingKey}
                                className="mx-1"
                            >
                                {deletingId === deletingKey ? 'Removing...' : 'Remove'}
                            </Button>
                        );
                    }
                    if (actions.length === 0) return null;
                    return <div className="flex justify-center gap-2">{actions}</div>;
                })()}
            </td>
        </tr>
    );
});

UserRow.displayName = 'UserRow';

interface SettingsClientProps {
    initialUsers: TenantUser[];
    initialTenantName: string;
    currentUserId: string;
    isSuperAdmin: boolean;
    tenantId: string;
}

export default function SettingsClient({
    initialUsers,
    initialTenantName,
    currentUserId,
    isSuperAdmin,
    tenantId
}: SettingsClientProps) {
    const router = useRouter();

    const [users, setUsers] = useState<TenantUser[]>(initialUsers);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    // We keep local state for these but initialize from props
    const [currentUser] = useState<string>(currentUserId);
    const [isSuperAdminUser] = useState<boolean>(isSuperAdmin);
    const [tenantName, setTenantName] = useState<string>(initialTenantName);

    // Memoized data loading function with optimized queries
    const loadTenantAndUsers = useCallback(async () => {
        if (!tenantId || !currentUserId) return;

        // Fetch tenant name
        const { data: tenantData } = await supabase
            .from("tenants")
            .select("name")
            .eq("id", tenantId)
            .single();

        if (tenantData) {
            setTenantName(tenantData.name);
        }

        const { data: members, error: membersError } = await supabase
            .from("tenant_members")
            .select("user_id, role, email, status")
            .eq("tenant_id", tenantId);

        if (membersError || !members) {
            console.error(membersError);
            return;
        }

        // Fetch projects in this tenant and project-level permissions (access)
        type ProjectRow = { id: string; name: string };
        type ProjectPermRow = { user_id: string; project_id: string };

        const { data: tenantProjects } = await supabase
            .from("projects")
            .select("id, name")
            .eq("tenant_id", tenantId);

        const projectIdList = (tenantProjects as ProjectRow[] | null || []).map((p) => p.id);
        const projectAccessByUser = new Map<string, string[]>();
        if (projectIdList.length > 0) {
            const { data: projPerms } = await supabase
                .from("project_permissions")
                .select("user_id, project_id")
                .in("project_id", projectIdList);

            const nameById = new Map<string, string>((tenantProjects as ProjectRow[] | null || []).map((p) => [p.id, p.name]));
            for (const row of (projPerms as ProjectPermRow[] | null || [])) {
                const arr = projectAccessByUser.get(row.user_id) || [];
                const name = nameById.get(row.project_id);
                if (name && !arr.includes(name)) arr.push(name);
                projectAccessByUser.set(row.user_id, arr);
            }
        }

        // Map users + projects
        const mapped = members
            .filter((m) => m.email)
            .map((m) => {
                return {
                    user_id: m.user_id,
                    role: m.role,
                    status: (m as { status?: string }).status,
                    email: m.email,
                    projects: (projectAccessByUser.get(m.user_id) || []).join(", "),
                };
            });

        setUsers(mapped);
    }, [tenantId, currentUserId]);


    useEffect(() => {
        if (!tenantId) return;

        const isLoadingRef = { current: false };

        // Debounced load function to prevent excessive calls
        const debouncedLoad = () => {
            if (isLoadingRef.current) return;
            isLoadingRef.current = true;
            loadTenantAndUsers().finally(() => {
                isLoadingRef.current = false;
            });
        };

        const channel = supabase
            .channel(`tenant-members-${tenantId}`)
            .on(
                'postgres_changes' as const,
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'tenant_members',
                    filter: `tenant_id=eq.${tenantId}`
                } as const,
                (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
                    setTimeout(() => debouncedLoad(), 500);
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'tenant_members',
                    filter: `tenant_id=eq.${tenantId}`
                },
                (payload) => {
                    setTimeout(() => debouncedLoad(), 500);
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'tenant_members',
                    filter: `tenant_id=eq.${tenantId}`
                },
                (payload) => {
                    debouncedLoad();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'project_permissions'
                },
                (payload) => {
                    debouncedLoad();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'credential_permissions'
                },
                (payload) => {
                    debouncedLoad();
                }
            )
            .subscribe((status, err) => {
                if (err) {
                    console.error('Real-time subscription error:', err);
                }
                if (status === 'CHANNEL_ERROR') {
                    // Force a manual refresh if real-time fails
                    setTimeout(() => debouncedLoad(), 1000);
                }
            });

        return () => {
            try {
                supabase.removeChannel(channel);
            } catch (error) {
                console.error('Error cleaning up real-time subscriptions:', error);
            }
        };
    }, [tenantId, loadTenantAndUsers]);



    async function handleDeleteUser(userId: string) {
        if (!tenantId) return;

        // Use toast confirmation instead of window.confirm
        toast(`Remove this user from the tenant? Their project and credential access will also be revoked.`, {
            description: '',
            action: {
                label: 'OK',
                onClick: async () => {
                    const originalUsers = [...users];
                    try {
                        setDeletingId(userId);
                        setUsers((prev) => prev.filter((u) => u.user_id !== userId));
                        // 1) Remove tenant membership
                        const { error: tmErr } = await supabase
                            .from("tenant_members")
                            .delete()
                            .eq("tenant_id", tenantId)
                            .eq("user_id", userId);
                        if (tmErr) throw tmErr;
                        // 2) Revoke project permissions for projects in this tenant
                        const { data: tenantProjects, error: projErr } = await supabase
                            .from("projects")
                            .select("id")
                            .eq("tenant_id", tenantId);
                        if (projErr) throw projErr;
                        const projectIds = (tenantProjects || []).map((p: { id: string }) => p.id);
                        if (projectIds.length > 0) {
                            const { error: ppErr } = await supabase
                                .from("project_permissions")
                                .delete()
                                .in("project_id", projectIds)
                                .eq("user_id", userId);
                            if (ppErr) throw ppErr;
                            // 3) Revoke credential permissions for credentials under those projects
                            const { data: creds, error: credErr } = await supabase
                                .from("credentials")
                                .select("id")
                                .in("project_id", projectIds);
                            if (credErr) throw credErr;
                            const credIds = (creds || []).map((c: { id: string }) => c.id);
                            if (credIds.length > 0) {
                                const { error: cpErr } = await supabase
                                    .from("credential_permissions")
                                    .delete()
                                    .in("credential_id", credIds)
                                    .eq("user_id", userId);
                                if (cpErr) throw cpErr;
                            }
                        }
                        // Success - single refresh to ensure consistency
                        setTimeout(() => {
                            void loadTenantAndUsers();
                        }, 500);
                    } catch (error) {
                        console.error("Failed to remove user:", error);
                        // Rollback optimistic update on error
                        setUsers(originalUsers);
                        toast.error(error instanceof Error ? error.message : "Failed to remove user");
                    } finally {
                        setDeletingId(null);
                    }
                },
            },
            cancel: {
                label: 'Cancel',
                onClick: () => toast.dismiss(),
            },
        });
    }

    const handleRemovePending = useCallback(async (email: string) => {
        if (!tenantId) return;
        if (!confirm("Cancel this pending invite?")) return;

        const originalUsers = [...users];

        try {
            const deletingKey = `pending:${email}`;
            setDeletingId(deletingKey);
            setUsers((prev) => prev.filter((u) => u.email !== email));

            const { error } = await supabase
                .from("tenant_members")
                .delete()
                .eq("tenant_id", tenantId)
                .eq("email", email)
                .is("user_id", null);
            if (error) throw error;

            // Success - single refresh to ensure consistency
            setTimeout(() => {
                void loadTenantAndUsers();
            }, 500);
        } catch (error) {
            console.error("Failed to remove pending invite:", error);
            setUsers(originalUsers);
            toast.error(error instanceof Error ? error.message : "Failed to remove pending invite");
        } finally {
            setDeletingId(null);
        }
    }, [tenantId, users, loadTenantAndUsers]);

    return (
        <div className="p-6">
            <div className="text-4xl font-bold mb-4">Settings</div>
            <div className="flex gap-4 mb-6 font-semibold">
                <Link
                    href={`/dashboard/${tenantId}/settings/assign`}
                    prefetch={true}
                    className="text-black no-underline hover:opacity-90 transition-opacity inline-block"
                    passHref
                >
                    <Button
                        asChild
                    >
                        <span className="text-black !text-black">Assign User to Tenant</span>
                    </Button>
                </Link>
            </div>

            {/* Users Table */}
            <div className="text-3xl font-semibold mb-4">
                User Table {tenantName && `- ${tenantName}`}
            </div>
            <div className="overflow-x-auto">
                <table className="w-full border border-gray-200 rounded">
                    <thead className="bg-gray-100">
                        <tr>
                            <th className="p-2 border">Email</th>
                            <th className="p-2 border">Role</th>
                            <th className="p-2 border">Status</th>
                            <th className="p-2 border">Projects</th>
                            <th className="p-2 border">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map((u) => (
                            <UserRow
                                key={`${u.user_id ?? 'pending'}:${u.email}:${u.role || ''}`}
                                user={u}
                                currentUserId={currentUser}
                                isSuperAdmin={isSuperAdminUser}
                                deletingId={deletingId}
                                onDeleteUser={handleDeleteUser}
                                onRemovePending={handleRemovePending}
                            />
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
