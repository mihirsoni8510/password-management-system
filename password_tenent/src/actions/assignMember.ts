"use server"

import { addTenantMemberByEmail } from '@/actions/users'

export async function assignUserToTenantByEmail(args: {
  tenantId: string
  email: string
  role?: 'user' | 'admin'
}) {
  try {
    await addTenantMemberByEmail({
      tenantId: args.tenantId,
      email: args.email.toLowerCase(),
      role: args.role ?? 'user',
    })
    return { success: true }
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : 'Failed to assign user by email'
    return {
      success: false,
      message,
    }
  }
}
