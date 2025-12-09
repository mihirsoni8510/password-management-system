import { getCachedRole, setCachedRole } from "../roleCache";
import { supabase } from "../supabase";


// Constants
export const ROLE_SUPER_ADMIN = 'super_admin';
export const ROLE_ADMIN = 'admin';
export const ROLE_USER = 'user';
export const TENANT_ACCESS_POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes

// Helper function to check if user is a super admin
export async function checkUserIsSuperAdmin(userId: string): Promise<boolean> {
    const { data: superAdminMemberships } = await supabase
        .from('tenant_members')
        .select('role')
        .eq('user_id', userId)
        .eq('role', ROLE_SUPER_ADMIN);

    return superAdminMemberships ? superAdminMemberships.length > 0 : false;
}

// Helper function to check tenant membership
export async function checkTenantMembership(userId: string, tenantId: string) {
    const { data: membership } = await supabase
        .from('tenant_members')
        .select('role, tenant_id')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId);

    return membership && membership.length > 0 ? membership[0] : null;
}

// Helper function to fetch user role for a tenant
export async function fetchUserRole(userId: string, tenantId: string): Promise<string | null> {
    // Check cache first
    let role = getCachedRole(userId);

    if (!role) {
        const [{ data: tenantMemberships }, isSuperAdmin] = await Promise.all([
            supabase
                .from('tenant_members')
                .select('role, tenant_id, user_id')
                .eq('tenant_id', tenantId)
                .eq('user_id', userId),
            checkUserIsSuperAdmin(userId)
        ]);

        role = tenantMemberships && tenantMemberships[0]?.role ? String(tenantMemberships[0].role) : null;

        if (!role && isSuperAdmin) {
            role = ROLE_SUPER_ADMIN;
        }

        if (role) {
            setCachedRole(userId, role);
        }
    }

    return role;
}

