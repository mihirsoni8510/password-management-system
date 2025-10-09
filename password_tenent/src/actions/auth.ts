'use server';

import { createServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/server';

export async function signInWithPassword(email: string, password: string) {
  const supabase =await createServerClient();
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  // Get user's role/membership
  const userId = data.user.id;
  let tenantMember: { role: string; tenant_id: string } | null = null;

  // Prefer rows already linked by user_id
  const { data: byUserId, error: byUserErr } = await supabase
    .from('tenant_members')
    .select('role, tenant_id')
    .eq('user_id', userId)
    .limit(1);
  if (byUserErr) return { error: byUserErr.message };
  if (byUserId && byUserId.length > 0) {
    tenantMember = byUserId[0] as { role: string; tenant_id: string };
  } else {
    // Fallback to email for legacy/unlinked rows
    const { data: byEmail, error: byEmailErr } = await supabase
      .from('tenant_members')
      .select('role, tenant_id')
      .eq('email', email.toLowerCase())
      .limit(1);
    if (byEmailErr) return { error: byEmailErr.message };
    if (byEmail && byEmail.length > 0) tenantMember = byEmail[0] as { role: string; tenant_id: string };
  }

  if (!tenantMember) {
    // User exists but has no tenant membership - this is now expected behavior
    // Allow login but redirect to a page where they can be assigned to tenants
    revalidatePath('/');
    return { 
      success: true, 
      role: 'unassigned', // Special role for users without tenant membership
      tenantId: null,
      message: 'User authenticated successfully but not assigned to any tenant. Please contact an administrator to assign you to a tenant.'
    };
  }

  // If not super admin, activate tenant membership
  if (tenantMember.role !== 'super_admin') {
    const { error: updateError } = await supabase
      .from('tenant_members')
      .update({ user_id: data.user.id, status: 'active' })
      .eq('email', email.toLowerCase())
      .is('user_id', null); // only link if still null

    if (updateError) {
      return { error: 'Failed to activate tenant membership.' };
    }
  }

  revalidatePath('/');
  return { 
    success: true, 
    role: tenantMember.role,
    tenantId: tenantMember.tenant_id
  };
}

export async function signOut() {
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  revalidatePath('/');
  return { success: true };
}

// Update user password using service role (for invite flows)
// Uses service role so it works even if the client session isn't established yet.
export async function updatePasswordWithToken(accessToken: string, newPassword: string) {
  if (!accessToken) return { error: 'Missing access token' };
  if (!newPassword) return { error: 'Missing password' };

  try {
    const admin = createAdminClient();

    // Decode the JWT to get the user ID
    const payload = JSON.parse(atob(accessToken.split('.')[1]));
    const userId = payload.sub;
    
    if (!userId) {
      return { error: 'Invalid token: no user ID found' };
    }
    
    // Update the user's password using admin client
    const { data: updateData, error: updateErr } = await admin.auth.admin.updateUserById(
      userId,
      { password: newPassword }
    );

    if (updateErr) {
      return { error: updateErr.message };
    }

    if (!updateData?.user) {
      return { error: 'Failed to update password' };
    }

    return { 
      success: true, 
      user: updateData.user 
    };
  } catch (error: unknown) {
    console.error('Error in updatePasswordWithToken:', error);
    return { error: error instanceof Error ? error.message : 'Failed to update password' };
  }
}

// Activate a pending tenant membership when user finishes setting password.
// Uses service role so it works even if the client session isn't established yet.
export async function activateMembershipAfterPassword(accessToken: string) {
  if (!accessToken) return { error: 'Missing access token' };

  try {
    const admin = createAdminClient();

    // Use admin.auth.admin.getUserById instead of getUser for service role
    // First, we need to decode the JWT to get the user ID
    const payload = JSON.parse(atob(accessToken.split('.')[1]));
    const userId = payload.sub;
    
    if (!userId) {
      return { error: 'Invalid token: no user ID found' };
    }

    // Get user data using admin client
    const { data: userData, error: userErr } = await admin.auth.admin.getUserById(userId);
    if (userErr || !userData?.user) {
      return { error: userErr?.message || 'Failed to read user from token' };
    }

    const user = userData.user;
    const email = (user.email || '').toLowerCase();
    if (!email) return { error: 'User email not found' };

    // Update tenant_members: set user_id and status to active for the invited row
    const { error: updateErr } = await admin
      .from('tenant_members')
      .update({ user_id: user.id, status: 'active' })
      .eq('email', email)
      .is('user_id', null);

    if (updateErr) return { error: updateErr.message };

    return { success: true };
  } catch (error: unknown) {
    console.error('Error in activateMembershipAfterPassword:', error);
    return { error: error instanceof Error ? error.message : 'Failed to activate membership' };
  }
}
