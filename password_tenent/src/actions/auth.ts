'use server';

import { createServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

export async function signInWithPassword(email: string, password: string) {
  const supabase =await createServerClient();
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  // Get user's role
  const { data: tenantMembers } = await supabase
    .from('tenant_members')
    .select('role, tenant_id')
    .eq('email', email.toLowerCase())
    .maybeSingle();

  if (!tenantMembers) {
    return { error: 'No tenant membership found for this email.' };
  }

  // If not super admin, activate tenant membership
  if (tenantMembers.role !== 'super_admin') {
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
    role: tenantMembers.role,
    tenantId: tenantMembers.tenant_id
  };
}

export async function signOut() {
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  revalidatePath('/');
  return { success: true };
}
