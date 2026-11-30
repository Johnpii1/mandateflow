import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  Activity,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { ApiError, apiRequest } from '../services/api'
import { useAuth } from '../auth/AuthContext'

type AgentStatus = 'draft' | 'active' | 'suspended' | 'archived'

type AdminAgent = {
  _id: string
  agentId: string
  name: string
  category: string
  description: string
  status: AgentStatus
  verificationStatus: 'unverified' | 'pending' | 'verified'
  isDiscoverable: boolean
  createdAt: string
}

type AdminUser = {
  _id: string
  email: string
  displayName: string
  role: 'user' | 'admin'
}

type AgentsResponse = {
  agents: AdminAgent[]
  pagination: { page: number; limit: number; total: number; pages: number }
}

const PAGE_SIZE = 100

async function fetchAllAgents(token: string): Promise<AdminAgent[]> {
  const firstPage = await apiRequest<AgentsResponse>(
    `/api/v1/admin/agents?page=1&limit=${PAGE_SIZE}`,
    { token },
  )
  const allAgents = [...firstPage.agents]

  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await apiRequest<AgentsResponse>(
      `/api/v1/admin/agents?page=${page}&limit=${PAGE_SIZE}`,
      { token },
    )
    allAgents.push(...result.agents)
  }

  return allAgents
}

const formatDate = (value?: string) => {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

const statusLabel: Record<AgentStatus, string> = {
  draft: 'Pending review',
  active: 'Active',
  suspended: 'Suspended',
  archived: 'Archived',
}

const statusStyle: Record<AgentStatus, string> = {
  draft: 'bg-amber-50 text-amber-700',
  active: 'bg-emerald-50 text-emerald-700',
  suspended: 'bg-orange-50 text-orange-700',
  archived: 'bg-slate-100 text-slate-600',
}

const AdminDashboardPage = () => {
  const { token } = useAuth()
  const [agents, setAgents] = useState<AdminAgent[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const loadDashboard = useCallback(async () => {
    if (!token) {
      setError('Your admin session is unavailable. Please sign in again.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    try {
      const [agentData, userData] = await Promise.all([
        fetchAllAgents(token),
        apiRequest<AdminUser[]>('/api/v1/admin/users', { token }),
      ])
      setAgents(agentData)
      setUsers(userData)
      setLastUpdated(new Date())
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const counts = useMemo(() => ({
    total: agents.length,
    pending: agents.filter(agent => agent.status === 'draft').length,
    active: agents.filter(agent => agent.status === 'active').length,
    suspended: agents.filter(agent => agent.status === 'suspended').length,
    archived: agents.filter(agent => agent.status === 'archived').length,
  }), [agents])

  const recentAgents = useMemo(() => [...agents]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6), [agents])

  const stats = [
    { label: 'Registered Agents', value: counts.total, description: 'All agent records', icon: Bot, color: 'bg-blue-50 text-blue-600' },
    { label: 'Pending Review', value: counts.pending, description: 'Drafts awaiting approval', icon: Clock3, color: 'bg-amber-50 text-amber-600' },
    { label: 'Active & Verified', value: counts.active, description: 'Approved marketplace agents', icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Registered Users', value: users.length, description: 'All platform accounts', icon: Users, color: 'bg-violet-50 text-violet-600' },
  ]

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#101B1B]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[260px] shrink-0 border-r border-[#E8EDE8] bg-white lg:flex lg:flex-col">
          <div className="flex h-[82px] items-center gap-3 border-b border-[#E8EDE8] px-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00A87D] text-white"><Bot size={22} /></div>
            <div><h1 className="text-lg font-extrabold tracking-tight">MandateFlow</h1><p className="text-[10px] font-bold uppercase tracking-[2px] text-[#929D98]">Administration</p></div>
          </div>
          <div className="px-5 py-7">
            <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-[#929D98]">Workspace</p>
            <nav className="space-y-2">
              <Link to="/admin" className="flex items-center gap-3 rounded-xl bg-[#E6F8F1] px-4 py-3 text-sm font-semibold text-[#008A66]"><LayoutDashboard size={18} />Dashboard</Link>
              <Link to="/admin/verification" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#586461] transition hover:bg-[#F5F8F5] hover:text-[#00A87D]"><ShieldCheck size={18} />Agent Management{counts.pending > 0 && <span className="ml-auto rounded-full bg-[#00A87D] px-2 py-0.5 text-[10px] font-bold text-white">{counts.pending}</span>}</Link>
              <a href="#registered-users" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#586461] transition hover:bg-[#F5F8F5] hover:text-[#00A87D]"><Users size={18} />Registered Users</a>
            </nav>
            <p className="mb-4 mt-10 px-3 text-[10px] font-bold uppercase tracking-[2px] text-[#929D98]">System</p>
            <div className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#586461]"><Activity size={18} />Platform Overview</div>
          </div>
          <div className="mt-auto border-t border-[#E8EDE8] p-5"><div className="rounded-2xl bg-[#F5F8F5] p-4"><div className="mb-3 flex items-center gap-2"><ShieldCheck size={18} className="text-[#00A87D]" /><span className="text-xs font-bold">Admin Workspace</span></div><p className="text-xs leading-5 text-[#929D98]">Manage users, agent approvals and marketplace access through the live API.</p><span className="mt-3 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Connected admin API</span></div></div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="flex min-h-[82px] items-center justify-between border-b border-[#E8EDE8] bg-white px-5 py-4 sm:px-8 lg:px-10">
            <div><p className="text-xs font-medium text-[#929D98]">Administration / Overview</p><h2 className="mt-1 text-lg font-bold sm:text-xl">Admin Dashboard</h2></div>
            <button onClick={() => void loadDashboard()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDE8] px-3 py-2.5 text-xs font-bold text-[#586461] hover:bg-[#F5F8F5] disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Refresh data</button>
          </header>

          <div className="mx-auto max-w-[1500px] space-y-8 p-5 sm:p-8 lg:p-10">
            <motion.section initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col justify-between gap-5 rounded-[24px] bg-[#101B1B] p-6 text-white sm:flex-row sm:items-center sm:p-9">
              <div className="max-w-xl"><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-[#9BEBD3]"><span className="h-2 w-2 rounded-full bg-[#00D6A0]" />Admin Control Center</div><h2 className="text-2xl font-bold leading-tight sm:text-3xl">Welcome to your <span className="text-[#00D6A0]">command center.</span></h2><p className="mt-3 text-sm leading-6 text-white/60">Monitor registered users, review agent submissions and manage marketplace access from one workspace.</p></div>
              <Link to="/admin/verification" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00A87D] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#008A66]">Manage Agents<ArrowUpRight size={17} /></Link>
            </motion.section>

            {error && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"><span>{error}</span><button onClick={() => void loadDashboard()} className="font-bold underline">Try again</button></div>}

            <section>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-lg font-bold">Platform Overview</h3><p className="mt-1 text-sm text-[#929D98]">Live registration and agent status statistics</p></div><span className="text-xs text-[#929D98]">{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Waiting for data'}</span></div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((stat, index) => { const Icon = stat.icon; return <motion.div key={stat.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }} className="min-w-0 rounded-2xl border border-[#E8EDE8] bg-white p-5 shadow-sm"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F8F5]"><Icon size={21} className={stat.color.split(' ').at(-1)} /></div><p className="mt-5 text-3xl font-extrabold tracking-tight">{loading ? '—' : stat.value}</p><p className="mt-1 text-sm font-semibold">{stat.label}</p><p className="mt-1 text-xs text-[#929D98]">{stat.description}</p></motion.div> })}
              </div>
            </section>

            <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
              <div className="min-w-0 overflow-hidden rounded-2xl border border-[#E8EDE8] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDE8] p-5 sm:p-6"><div><h3 className="font-bold">Recent Agent Registrations</h3><p className="mt-1 text-xs text-[#929D98]">Latest agent records from the server</p></div><Link to="/admin/verification" className="inline-flex items-center gap-1 text-xs font-bold text-[#00A87D]">View all<ChevronRight size={15} /></Link></div>
                {loading ? <div className="p-8 text-center text-sm text-[#929D98]">Loading agent records…</div> : recentAgents.length ? <div className="divide-y divide-[#E8EDE8]">{recentAgents.map(agent => <div key={agent.agentId} className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center sm:px-6"><div className="flex min-w-0 items-center gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F8F1] text-[#008A66]"><Bot size={21} /></div><div className="min-w-0"><p className="break-words text-sm font-bold">{agent.name}</p><p className="mt-1 text-xs text-[#929D98]">{agent.category} · {formatDate(agent.createdAt)}</p></div></div><span className={`w-fit rounded-full px-3 py-1.5 text-[10px] font-bold ${statusStyle[agent.status]}`}>{statusLabel[agent.status]}</span></div>)}</div> : <div className="p-10 text-center text-sm text-[#929D98]">No agent records found.</div>}
              </div>

              <div className="min-w-0 rounded-2xl border border-[#E8EDE8] bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><h3 className="font-bold">Agent Status Breakdown</h3><p className="mt-1 text-xs text-[#929D98]">Current lifecycle status</p></div><Activity size={20} className="text-[#00A87D]" /></div><div className="mt-7 space-y-5">{([{ label: 'Active', value: counts.active, color: 'bg-[#00A87D]' }, { label: 'Pending review', value: counts.pending, color: 'bg-amber-400' }, { label: 'Suspended', value: counts.suspended, color: 'bg-orange-400' }, { label: 'Archived', value: counts.archived, color: 'bg-slate-400' }] as const).map(item => <div key={item.label}><div className="mb-2 flex items-center justify-between text-sm"><span className="text-[#586461]">{item.label}</span><span className="font-bold">{loading ? '—' : item.value}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#EEF2EE]"><div className={`h-full rounded-full ${item.color}`} style={{ width: `${counts.total ? (item.value / counts.total) * 100 : 0}%` }} /></div></div>)}</div><Link to="/admin/verification" className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00A87D] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#008A66]">Open Agent Management<ArrowUpRight size={17} /></Link></div>
            </section>

            <section id="registered-users" className="overflow-hidden rounded-2xl border border-[#E8EDE8] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDE8] p-5 sm:p-6"><div><h3 className="font-bold">Registered Users</h3><p className="mt-1 text-xs text-[#929D98]">Accounts returned by the admin users endpoint</p></div><span className="rounded-full bg-[#F5F8F5] px-3 py-1.5 text-xs font-semibold text-[#586461]">{loading ? '—' : users.length} users</span></div>
              {loading ? <p className="p-6 text-sm text-[#929D98]">Loading users…</p> : users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-[#F7F9F7] text-xs text-[#929D98]"><tr><th className="px-5 py-3 font-semibold">Name</th><th className="px-5 py-3 font-semibold">Email</th><th className="px-5 py-3 font-semibold">Role</th></tr></thead><tbody className="divide-y divide-[#E8EDE8]">{users.slice(0, 10).map(user => <tr key={user._id}><td className="px-5 py-4 font-semibold">{user.displayName}</td><td className="px-5 py-4 text-[#586461]">{user.email}</td><td className="px-5 py-4"><span className="rounded-full bg-[#F5F8F5] px-2.5 py-1 text-xs font-semibold capitalize">{user.role}</span></td></tr>)}</tbody></table>{users.length > 10 && <p className="border-t border-[#E8EDE8] px-5 py-3 text-xs text-[#929D98]">Showing 10 of {users.length} users.</p>}</div> : <p className="p-6 text-sm text-[#929D98]">No registered users found.</p>}
            </section>

            <footer className="flex flex-col justify-between gap-2 border-t border-[#E8EDE8] pt-6 text-xs text-[#929D98] sm:flex-row"><p>© 2026 MandateFlow. Admin Workspace.</p><p>Data retrieved from authenticated admin endpoints.</p></footer>
          </div>
        </main>
      </div>
    </div>
  )
}

export default AdminDashboardPage
