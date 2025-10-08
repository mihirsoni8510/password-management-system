import Link from 'next/link'
import { redirect } from 'next/navigation'
import { assignUserToTenantByEmail } from '@/actions/assignMember'
import { getAuthUsers } from '@/actions/tenants'

type SearchParams = Record<string, string | string[] | undefined>
type RouteParams = { id: string }

export default async function AssignMemberPage({
  params,
  searchParams,
}: {
  params: RouteParams | Promise<RouteParams>
  searchParams?: SearchParams | Promise<SearchParams>
}) {
  const { id } = await params
  const sp: SearchParams = searchParams ? await Promise.resolve(searchParams) : {}
  
  // Fetch all authenticated users
  const authUsers = await getAuthUsers()

  async function action(formData: FormData) {
    'use server'
    const email = String(formData.get('email') || '').trim().toLowerCase()
    const role = (String(formData.get('role') || 'user').toLowerCase() === 'admin' ? 'admin' : 'user') as 'user' | 'admin'
    if (!email) return
    const result = await assignUserToTenantByEmail({ tenantId: id, email, role })
    if (!result?.success) {
      const msg = encodeURIComponent(result?.message || 'Failed to assign user by email')
      redirect(`/dashboard/${id}/settings/assign?error=${msg}`)
    }
    redirect(`/dashboard/${id}/settings`)
  }

  return (
    <div className="max-w-lg p-6">
      <h1 className="text-2xl font-semibold mb-4">Assign Tenant</h1>
      {(() => {
        const errorParam = sp.error
        const errorMessage = Array.isArray(errorParam) ? errorParam[0] : errorParam
        return errorMessage ? (
        <div className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700">
          {errorMessage}
        </div>
        ) : null
      })()}
      <p className="text-sm text-gray-600 mb-6">
        Select a user and assign them a role in this tenant.
      </p>

      <form action={action} className="space-y-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Select User</label>
          <select
            name="email"
            required
            className="border rounded px-3 py-2"
          >
            <option value="">Choose a user...</option>
            {authUsers.map((user) => (
              <option key={user.id} value={user.email}>
                {user.email}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Role</label>
          <select name="role" defaultValue="user" className="border rounded px-3 py-2">
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className="rounded bg-blue-600 text-white px-4 py-2">
            Assign to Tenant
          </button>
          <Link href={`/dashboard/${id}/settings`} className="text-sm text-gray-600 hover:underline">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
