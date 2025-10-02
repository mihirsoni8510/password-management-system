'use server';

import { createServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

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
    return { error: 'No tenant membership found for this email.' };
  }

  // If not super admin, activate tenant membership
  if (tenantMember.role !== 'super_admin') {
    const { error: updateError } = await supabase
      .from('tenant_members')
      .update({ user_id: data.user.id })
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
