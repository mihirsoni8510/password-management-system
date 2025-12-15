import { useState, useEffect, useCallback } from 'react';
import { fetchUserRole } from '@/lib/helper/CheckUserIsSuperAdmin';
import { useSession } from '@/components/providers/session-provider';

export function useUserRole(tenantId?: string) {
    const { user, loading: sessionLoading } = useSession();
    const [role, setRole] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const getRole = useCallback(async () => {
        // If we're still loading session, don't do anything yet
        if (sessionLoading) return;

        if (!user || !tenantId) {
            setRole(null);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const fetchedRole = await fetchUserRole(user.id, tenantId);
            setRole(fetchedRole);
        } catch (error) {
            console.error('Error fetching role:', error);
            setRole(null);
        } finally {
            setLoading(false);
        }
    }, [user, tenantId, sessionLoading]);

    useEffect(() => {
        getRole();
    }, [getRole]);

    return { role, loading, refreshRole: getRole };
}
