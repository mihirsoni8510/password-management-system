'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams, useSearchParams } from 'next/navigation'
import { assignUserToTenantByEmail } from '@/actions/assignMember'
import { getAuthUsers } from '@/actions/tenants'

// Types
type UserRole = 'user' | 'admin'

interface AuthUser {
  id: string
  email: string
}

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
  return normalizedRole === 'admin' ? 'admin' : DEFAULT_ROLE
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

  const [authUsers, setAuthUsers] = useState<AuthUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const errorMessage = searchParams.get('error')

  useEffect(() => {
    async function loadUsers() {
      try {
        const users = await getAuthUsers()
        setAuthUsers(users)
      } catch (error) {
        console.error('Failed to load users:', error)
      } finally {
        setIsLoading(false)
      }
    }
    loadUsers()
  }, [])

  async function handleAssignUser(formData: FormData) {
    setIsSubmitting(true)

    // Extract and validate form data
    const emailInput = String(formData.get('email') || '')
    const roleInput = String(formData.get('role') || DEFAULT_ROLE)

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
    <div className="max-w-lg p-6">
      <h1 className="text-2xl font-semibold mb-4"></h1>

      {/* Error Message Display */}
      {errorMessage && (
        <div className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700">
          {errorMessage}
        </div>
      )}
      <p className="text-sm text-gray-600 mb-6">
        Select a user and assign them a role in this tenant.
      </p>

      <form action={handleAssignUser} className="space-y-4">
        {/* User Selection */}
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium">
            Select User
          </label>
          <select
            id="email"
            name="email"
            required
            disabled={isSubmitting}
            className="border rounded px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
          >
            <option value="">Choose a user...</option>
            {authUsers.map((user) => (
              <option key={user.id} value={user.email}>
                {user.email}
              </option>
            ))}
          </select>
        </div>

        {/* Role Selection */}
        <div className="flex flex-col gap-1">
          <label htmlFor="role" className="text-sm font-medium">
            Role
          </label>
          <select
            id="role"
            name="role"
            defaultValue={DEFAULT_ROLE}
            disabled={isSubmitting}
            className="border rounded px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
          >
            {ROLE_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Assigning...' : 'Assign to Tenant'}
          </button>
          <button
            type="button"
            onClick={() => router.push(`/dashboard/${tenantId}/settings`)}
            disabled={isSubmitting}
            className="text-sm text-gray-600 hover:text-gray-800 hover:underline transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
