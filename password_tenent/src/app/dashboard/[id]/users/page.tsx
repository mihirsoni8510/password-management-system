"use client";
import { useCallback, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import InviteUserModal from "@/components/InviteUserModal";
import { useAuthUsers, useDeleteAuthUser } from "@/hooks/useTenants";
import { User, Trash2 } from "lucide-react";
import { useSession } from '@/components/providers/session-provider';
import { toast } from "sonner";
// Types
interface UserData {
  id: string;
  email: string;
  role: string;
  email_confirmed_at: string | null;
  created_at: string;
  last_sign_in_at: string | null;
}
type RoleType = 'super_admin' | 'admin' | 'user';
// Constants
const ROLE_COLORS: Record<RoleType, string> = {
  super_admin: 'bg-purple-100 text-purple-800',
  admin: 'bg-blue-100 text-blue-800',
  user: 'bg-green-100 text-green-800'
} as const;
const STATUS_COLORS = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-yellow-100 text-yellow-800'
} as const;
const DEFAULT_ROLE_COLOR = 'bg-gray-100 text-gray-800';
export default function UsersPage() {
  const { id } = useParams();
  const tenantId = id as string;
  const { isLoggingOut } = useSession();
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const { data: users = [], isLoading, error, refetch } = useAuthUsers();
  const deleteAuthUserMutation = useDeleteAuthUser();
  // Utility functions
  const formatDate = useCallback((dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  }, []);
  const getStatusBadge = useCallback((emailConfirmed: boolean) => {
    return {
      color: emailConfirmed ? STATUS_COLORS.active : STATUS_COLORS.inactive,
      text: emailConfirmed ? 'ACTIVE' : 'PENDING'
    };
  }, []);
  const getRoleBadge = useCallback((role: string) => {
    const normalizedRole = role as RoleType;
    return {
      color: ROLE_COLORS[normalizedRole] || DEFAULT_ROLE_COLOR,
      text: role.replace('_', ' ').toUpperCase()
    };
  }, []);
  const handleDeleteUser = useCallback(async (userId: string, userEmail: string) => {
    const confirmDelete = async () => {
      try {
        await deleteAuthUserMutation.mutateAsync(userId);
        toast.success("User deleted successfully", {
          description: (
            <span style={{ color: '#000000', fontWeight: '500' }}>
              {userEmail} has been permanently removed from the system.
            </span>
          )
        });
      } catch (error) {
        toast.error("Failed to delete user", {
          description: error instanceof Error ? error.message : 'An unexpected error occurred'
        });
      }
    };
    toast(`Are you sure you want to permanently delete user "${userEmail}" from the system?`, {
      description: (
        <span style={{ color: '#000000', fontWeight: '500' }}>
          This action cannot be undone.
        </span>
      ),
      action: {
        label: "Delete",
        onClick: confirmDelete,
      },
      cancel: {
        label: "Cancel",
        onClick: () => toast.dismiss()
      }
    });
  }, [deleteAuthUserMutation]);
  const handleInviteSuccess = useCallback(() => {
    refetch();
    setInviteModalOpen(false);
  }, [refetch]);
  // Skeleton Components
  const SkeletonRow = useCallback(() => (
    <TableRow>
      <TableCell>
        <div className="h-4 bg-gray-200 rounded animate-pulse w-48"></div>
      </TableCell>
      <TableCell>
        <div className="h-6 bg-gray-200 rounded-full animate-pulse w-16"></div>
      </TableCell>
      <TableCell>
        <div className="h-6 bg-gray-200 rounded-full animate-pulse w-16"></div>
      </TableCell>
      <TableCell>
        <div className="h-4 bg-gray-200 rounded animate-pulse w-24"></div>
      </TableCell>
      <TableCell>
        <div className="h-4 bg-gray-200 rounded animate-pulse w-20"></div>
      </TableCell>
      <TableCell className="text-right">
        <div className="h-8 bg-gray-200 rounded animate-pulse w-8 ml-auto"></div>
      </TableCell>
    </TableRow>
  ), []);
  // Memoized components
  const LoadingState = useMemo(() => (
    <div className="p-6 space-y-6">
      {/* Header Skeleton */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 bg-gray-200 rounded animate-pulse"></div>
          <div className="h-8 bg-gray-200 rounded animate-pulse w-64"></div>
        </div>
        <div className="h-10 bg-gray-200 rounded animate-pulse w-32"></div>
      </div>
      {/* Users Table Skeleton */}
      <Card>
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <div className="h-6 bg-gray-200 rounded animate-pulse w-32"></div>
          </div>
          
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-20"></div>
                </TableHead>
                <TableHead>
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-10"></div>
                </TableHead>
                <TableHead>
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-12"></div>
                </TableHead>
                <TableHead>
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-14"></div>
                </TableHead>
                <TableHead>
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-16"></div>
                </TableHead>
                <TableHead className="text-right">
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-14 ml-auto"></div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, index) => (
                <SkeletonRow key={index} />
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  ), [SkeletonRow]);
  const ErrorState = useMemo(() => (
    <div className="p-6">
      <div className="flex items-center justify-center">
        <div className="text-center">
          <User className="h-12 w-12 mx-auto mb-4 opacity-50 text-red-500" />
          <h2 className="text-xl font-semibold text-red-600 mb-2">Access Denied</h2>
          <p className="text-gray-600">You don&apos;t have permission to view the users page.</p>
          <p className="text-sm text-gray-500 mt-2">Only admins and super admins can access this page.</p>
        </div>
      </div>
    </div>
  ), []);
  const EmptyState = useMemo(() => (
    <div className="text-center py-8 text-gray-500">
      <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
      <p>No authenticated users found in the system.</p>
    </div>
  ), []);
  // Early returns for loading and error states
if (isLoading || isLoggingOut) {
  return isLoggingOut ? (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">Signing out...</div>
      </div>
    </div>
  ) : LoadingState;
}
if (error) return ErrorState;
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <User className="h-6 w-6" />
          <h1 className="text-2xl font-bold">All Authenticated Users</h1>
        </div>
        <Button onClick={() => setInviteModalOpen(true)}>
          Invite New User
        </Button>
      </div>
      {/* Users Table */}
      <Card>
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">All Users ({users.length})</h2>
          </div>
          
          {users.length === 0 ? EmptyState : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-center">Email</TableHead>
                  <TableHead className="text-center">Role</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Created Date</TableHead>
                  <TableHead className="text-center">Last Sign In</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const statusBadge = getStatusBadge(!!user.email_confirmed_at);
                  const roleBadge = getRoleBadge(user.role);
                  
                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium w-1/4">
                        {user.email}
                      </TableCell>
                      <TableCell className="text-center w-[15%] min-w-[100px]">
                        <div className="flex justify-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${roleBadge.color}`}>
                            {roleBadge.text}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadge.color}`}>
                            {statusBadge.text}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {user.created_at ? formatDate(user.created_at) : 'N/A'}
                      </TableCell>
                      <TableCell className="text-center">
                        {user.last_sign_in_at ? formatDate(user.last_sign_in_at) : 'Never'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="outline"
                          size="icon"
                          className="bg-red-600 hover:bg-red-700 text-black rounded-lg"
                          onClick={() => handleDeleteUser(user.id, user.email)}
                          disabled={deleteAuthUserMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
      {/* Add User Modal */}
      <InviteUserModal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        tenantId={tenantId}
        onSuccess={handleInviteSuccess}
      />
    </div>
  );
}