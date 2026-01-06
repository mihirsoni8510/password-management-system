'use client'

import { useState } from 'react'
import { useRouter, useParams, useSearchParams } from 'next/navigation'
import { assignUserToTenantByEmail } from '@/actions/assignMember'
import { useAuthUsers } from '@/hooks/useTenants'
import { UserSelect } from '@/components/Settings/UserSelect'
import { RoleSelect } from '@/components/Settings/RoleSelect'
import { UserData, UserRole } from '@/types/types'

// Constants
const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'user', label: 'User' },
  { value: 'admin', label: 'Admin' }
] as const

const DEFAULT_ROLE: UserRole = 'user'
const ERROR_MESSAGES = {
  DEFAULT: 'Failed to assign user by email',
  EMPTY_EMAIL: 'Email is required'
} as const

// Utility functions
function validateAndNormalizeRole(roleInput: string): UserRole {
  const normalizedRole = roleInput.toLowerCase().trim()
  return (normalizedRole === 'admin' ? 'admin' : DEFAULT_ROLE) as UserRole
}

function validateEmail(email: string): string | null {
  const trimmedEmail = email.trim().toLowerCase()
  return trimmedEmail || null
}

export default function AssignMemberPage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const tenantId = params.id as string

  // Use the hook instead of manual fetching
  const { data: authUsersRaw = [], isLoading } = useAuthUsers() as { data: UserData[]; isLoading: boolean }
  // Filter out super admins or specific users that shouldn't be assignable
  const authUsers = authUsersRaw.filter(u => u.role !== 'super_admin');
  const [isSubmitting, setIsSubmitting] = useState(false)
  const errorMessage = searchParams.get('error')

  async function handleAssignUser(formData: FormData) {
    setIsSubmitting(true)

    // Extract and validate form data
    const emailOrId = String(formData.get('email') || '')
    const roleInput = String(formData.get('role') || DEFAULT_ROLE)

    // Find user to ensure we have the email (UserSelect returns ID by default)
    const selectedUser = authUsers.find(u => u.id === emailOrId || u.email === emailOrId)
    const emailInput = selectedUser?.email || emailOrId

    const email = validateEmail(emailInput)
    const role = validateAndNormalizeRole(roleInput)

    // Early return if email is invalid
    if (!email) {
      const errorMsg = encodeURIComponent(ERROR_MESSAGES.EMPTY_EMAIL)
      router.push(`/dashboard/${tenantId}/settings/assign?error=${errorMsg}`)
      setIsSubmitting(false)
      return
    }

    // Attempt to assign user to tenant
    const result = await assignUserToTenantByEmail({
      tenantId,
      email,
      role
    })

    // Handle assignment result
    if (!result?.success) {
      const errorMsg = encodeURIComponent(result?.message || ERROR_MESSAGES.DEFAULT)
      router.push(`/dashboard/${tenantId}/settings/assign?error=${errorMsg}`)
      setIsSubmitting(false)
      return
    }

    // Success - redirect to settings
    router.push(`/dashboard/${tenantId}/settings`)
  }

  return (
    <div className="max-w-lg p-4 sm:p-6 w-full overflow-hidden">
      <h1 className="text-2xl font-semibold mb-2">Assign User</h1>

      {/* Error Message Display */}
      {errorMessage && (
        <div className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700 text-sm">
          {errorMessage}
        </div>
      )}
      <p className="text-sm text-gray-600 mb-6">
        Select a user and assign them a role in this tenant.
      </p>

      <form action={handleAssignUser} className="space-y-6">
        {/* User Selection */}
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-medium">
            Select User
          </label>
          <UserSelect
            id="email"
            name="email"
            users={authUsers}
            required
            disabled={isSubmitting}
            placeholder="Select a user"
            emptyMessage="No users found"
            className="w-full"
            isLoading={isLoading}
          />
        </div>

        {/* Role Selection */}
        <div className="flex flex-col gap-2">
          <label htmlFor="role" className="text-sm font-medium">
            Role
          </label>
          <RoleSelect
            id="role"
            name="role"
            options={ROLE_OPTIONS}
            defaultValue={DEFAULT_ROLE}
            disabled={isSubmitting}
            className="w-full"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded bg-blue-600 !text-white px-4 py-2 hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto order-1 sm:order-1"
          >
            {isSubmitting ? 'Assigning...' : 'Assign to Tenant'}
          </button>
          <button
            type="button"
            onClick={() => router.push(`/dashboard/${tenantId}/settings`)}
            disabled={isSubmitting}
            className="text-sm text-gray-600 hover:text-gray-800 hover:underline transition-colors disabled:opacity-50 w-full sm:w-auto py-2 order-2 sm:order-2"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
