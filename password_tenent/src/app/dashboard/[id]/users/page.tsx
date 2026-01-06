"use client";
import { useCallback, memo } from "react";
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
import { User, Trash2, Plus } from "lucide-react";
import { useSession } from '@/components/providers/session-provider';
import { toast } from "sonner";
import { useState } from "react";
import { formatDate } from "@/lib/utils/date";
import { RoleType, UserData } from "@/types/types";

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

interface StatusBadgeProps {
  status: string;
}

const StatusBadge = memo(({ status }: StatusBadgeProps) => {
  const isActive = status === 'active';
  const color = isActive ? STATUS_COLORS.active : STATUS_COLORS.inactive;
  const text = isActive ? 'ACTIVE' : 'PENDING';

  return (
    <div className="flex justify-center">
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${color}`}>
        {text}
      </span>
    </div>
  );
});

StatusBadge.displayName = 'StatusBadge';

interface RoleBadgeProps {
  role: string;
}

const RoleBadge = memo(({ role }: RoleBadgeProps) => {
  const normalizedRole = role as RoleType;
  const color = ROLE_COLORS[normalizedRole] || DEFAULT_ROLE_COLOR;
  const text = role.replace('_', ' ').toUpperCase();

  return (
    <div className="flex justify-center">
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${color}`}>
        {text}
      </span>
    </div>
  );
});

RoleBadge.displayName = 'RoleBadge';

const SkeletonRow = memo(() => (
  <TableRow>
    <TableCell>
      <div className="h-4 bg-gray-200 rounded animate-pulse w-48"></div>
    </TableCell>
    <TableCell>
      <div className="h-6 bg-gray-200 rounded-full animate-pulse w-16 mx-auto"></div>
    </TableCell>
    <TableCell>
      <div className="h-6 bg-gray-200 rounded-full animate-pulse w-16 mx-auto"></div>
    </TableCell>
    <TableCell>
      <div className="h-4 bg-gray-200 rounded animate-pulse w-24 mx-auto"></div>
    </TableCell>
    <TableCell>
      <div className="h-4 bg-gray-200 rounded animate-pulse w-20 mx-auto"></div>
    </TableCell>
    <TableCell className="text-center">
      <div className="h-8 bg-gray-200 rounded animate-pulse w-8 mx-auto"></div>
    </TableCell>
  </TableRow>
));

SkeletonRow.displayName = 'SkeletonRow';

const LoadingState = () => (
  <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
    {/* Header Skeleton */}
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 bg-gray-200 rounded animate-pulse"></div>
        <div className="h-8 bg-gray-200 rounded animate-pulse w-48 sm:w-64"></div>
      </div>
      <div className="h-10 bg-gray-200 rounded animate-pulse w-full sm:w-32"></div>
    </div>

    {/* Users Table Skeleton */}
    <Card>
      <div className="p-6">
        <div className="flex justify-between items-center mb-4">
          <div className="h-6 bg-gray-200 rounded animate-pulse w-32"></div>
        </div>

        <div className="overflow-x-auto">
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
      </div>
    </Card>
  </div>
);

const ErrorState = () => (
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
);

const EmptyState = () => (
  <div className="text-center py-8 text-gray-500">
    <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
    <p>No authenticated users found in the system.</p>
  </div>
);

const LoggingOutState = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="flex flex-col items-center space-y-4">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      <div className="text-sm text-muted-foreground">Signing out...</div>
    </div>
  </div>
);


interface UserRowProps {
  user: UserData;
  onDelete: (userId: string, userEmail: string) => void;
  isDeleting: boolean;
}



const UserRow = memo(({ user, onDelete, isDeleting }: UserRowProps) => {

  return (
    <TableRow key={user.id}>
      <TableCell className="font-medium">
        {user.email}
      </TableCell>
      <TableCell className="text-center w-[15%] min-w-[100px]">
        <RoleBadge role={user.role} />
      </TableCell>
      <TableCell className="text-center">
        <StatusBadge status={user.status} />
      </TableCell>
      <TableCell className="text-center min-w-[120px]">
        {user.created_at ? formatDate(user.created_at) : 'N/A'}
      </TableCell>
      <TableCell className="text-center min-w-[120px]">
        {user.last_sign_in_at ? formatDate(user.last_sign_in_at) : 'Never'}
      </TableCell>
      <TableCell className="text-center">
        {user.role !== 'super_admin' && (
          <Button
            variant="default"
            size="icon"
            className="bg-red-600 hover:bg-red-700 text-white rounded-lg"
            onClick={() => onDelete(user.id, user.email)}
            disabled={isDeleting}
          >
            <Trash2 className="h-4 w-4 text-white" />
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
});

UserRow.displayName = 'UserRow';


export default function UsersPage() {
  const { id } = useParams();
  const tenantId = id as string;
  const { isLoggingOut } = useSession();

  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const { data: users = [], isLoading, error, refetch } = useAuthUsers();
  const typedUsers: UserData[] = users;
  const deleteAuthUserMutation = useDeleteAuthUser();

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

  if (isLoggingOut) return <LoggingOutState />;
  if (error) return <ErrorState />;

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Authenticated Users</h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            Manage and invite new users to your workspace.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <Button onClick={() => setInviteModalOpen(true)} className="w-full sm:w-auto !text-white">
            <Plus className="mr-2 h-4 w-4" /> Invite New User
          </Button>
        </div>
      </div>

      {/* Users Table */}
      <Card>
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">
              All Users {!isLoading && `(${typedUsers.length})`}
            </h2>
          </div>

          {!isLoading && typedUsers.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px]">Email</TableHead>
                    <TableHead className="text-center min-w-[100px]">Role</TableHead>
                    <TableHead className="text-center min-w-[100px]">Status</TableHead>
                    <TableHead className="text-center min-w-[140px]">Created Date</TableHead>
                    <TableHead className="text-center min-w-[140px]">Last Sign In</TableHead>
                    <TableHead className="text-center min-w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    // Show skeleton rows when loading
                    Array.from({ length: 3 }).map((_, index) => (
                      <SkeletonRow key={index} />
                    ))
                  ) : (
                    // Show actual user data when loaded
                    typedUsers.map((user: UserData) => (
                      <UserRow
                        key={user.id}
                        user={user}
                        onDelete={handleDeleteUser}
                        isDeleting={deleteAuthUserMutation.isPending}
                      />
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </Card>

      {/* Invite User Modal */}
      <InviteUserModal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        tenantId={tenantId}
        onSuccess={handleInviteSuccess}
      />
    </div>
  );
}