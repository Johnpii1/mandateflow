import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Globe,
  LayoutDashboard,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { ApiError, apiRequest } from '../services/api'
import { useAuth } from '../auth/AuthContext'

type AgentStatus = 'draft' | 'active' | 'suspended' | 'archived'
type VerificationStatus = 'unverified' | 'pending' | 'verified'
type Pricing = { model: 'fixed' | 'hourly' | 'per-task'; amount: string; token: string; chainId: number }
type AdminAgent = {
  _id: string
  agentId: string
  name: string
  slug: string
  description: string
  avatarUrl?: string
  category: string
  capabilities: string[]
  serviceDescription: string
  pricing: Pricing
  endpointUrl?: string
  status: AgentStatus
  verificationStatus: VerificationStatus
  isDiscoverable: boolean
  createdAt: string
  updatedAt: string
}
type AgentsResponse = {
  agents: AdminAgent[]
  pagination: { page: number; limit: number; total: number; pages: number }
}
type Tab = 'all' | AgentStatus

const PAGE_SIZE = 100
const tabs: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All agents' },
  { value: 'draft', label: 'Pending' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'archived', label: 'Archived' },
]
const statusLabel: Record<AgentStatus, string> = {
  draft: 'Pending review', active: 'Active', suspended: 'Suspended', archived: 'Archived',
}
const statusStyle: Record<AgentStatus, string> = {
  draft: 'bg-amber-50 text-amber-700', active: 'bg-emerald-50 text-emerald-700',
  suspended: 'bg-orange-50 text-orange-700', archived: 'bg-slate-100 text-slate-600',
}

async function fetchAllAgents(token: string): Promise<AdminAgent[]> {
  const firstPage = await apiRequest<AgentsResponse>(`/api/v1/admin/agents?page=1&limit=${PAGE_SIZE}`, { token })
  const allAgents = [...firstPage.agents]
  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await apiRequest<AgentsResponse>(`/api/v1/admin/agents?page=${page}&limit=${PAGE_SIZE}`, { token })
    allAgents.push(...result.agents)
  }
  return allAgents
}

const formatDate = (value?: string) => {
  if (!value) return 'Not provided'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not provided' : date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

const AdminVerificationPage = () => {
  const { token } = useAuth()
  const [agents, setAgents] = useState<AdminAgent[]>([])
  const [activeTab, setActiveTab] = useState<Tab>('draft')
  const [search, setSearch] = useState('')
  const [selectedAgent, setSelectedAgent] = useState<AdminAgent | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyAgentId, setBusyAgentId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const loadAgents = useCallback(async () => {
    if (!token) {
      setError('Your admin session is unavailable. Please sign in again.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await fetchAllAgents(token)
      setAgents(result)
      setSelectedAgent(current => current ? result.find(agent => agent.agentId === current.agentId) ?? null : null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load agent records.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { void loadAgents() }, [loadAgents])

  const counts = useMemo(() => ({
    all: agents.length,
    draft: agents.filter(agent => agent.status === 'draft').length,
    active: agents.filter(agent => agent.status === 'active').length,
    suspended: agents.filter(agent => agent.status === 'suspended').length,
    archived: agents.filter(agent => agent.status === 'archived').length,
  }), [agents])

  const filteredAgents = useMemo(() => agents.filter(agent => {
    const matchesTab = activeTab === 'all' || agent.status === activeTab
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || [agent.name, agent.agentId, agent.category, agent.slug]
      .some(value => value.toLowerCase().includes(query))
    return matchesTab && matchesSearch
  }), [agents, activeTab, search])

  const updateAgentStatus = async (agent: AdminAgent, nextStatus: Exclude<AgentStatus, 'draft'>) => {
    if (!token) {
      setError('Your admin session is unavailable. Please sign in again.')
      return
    }
    if (nextStatus === 'archived' && !window.confirm(`Archive ${agent.name}? This action cannot be undone using the current admin API.`)) return

    setBusyAgentId(agent.agentId)
    setError('')
    setFeedback('')
    try {
      const updated = await apiRequest<AdminAgent>(
        `/api/v1/admin/agents/${encodeURIComponent(agent.agentId)}/status`,
        { method: 'PATCH', token, body: { status: nextStatus } },
      )
      setAgents(current => current.map(item => item.agentId === updated.agentId ? updated : item))
      setSelectedAgent(current => current?.agentId === updated.agentId ? updated : current)
      setFeedback(`${updated.name} is now ${statusLabel[updated.status].toLowerCase()}.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update this agent.')
    } finally {
      setBusyAgentId(null)
    }
  }

  const actionButtons = (agent: AdminAgent, inModal = false) => {
    const buttonBase = inModal ? 'flex-1' : ''
    const busy = busyAgentId === agent.agentId
    return <div className={`flex flex-wrap items-center gap-2 ${inModal ? 'border-t border-[#E8EDE8] pt-5' : ''}`}>
      {agent.status === 'draft' && <>
        <button disabled={busy} onClick={() => void updateAgentStatus(agent, 'active')} className={`${buttonBase} inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A87D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#008A66] disabled:opacity-50`}><CheckCircle2 size={15} />{busy ? 'Updating…' : 'Approve'}</button>
        <button disabled={busy} onClick={() => void updateAgentStatus(agent, 'archived')} className={`${buttonBase} inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50`}><Archive size={15} />Archive</button>
      </>}
      {agent.status === 'active' && <>
        <button disabled={busy} onClick={() => void updateAgentStatus(agent, 'suspended')} className={`${buttonBase} rounded-xl border border-orange-200 px-4 py-2.5 text-xs font-bold text-orange-700 hover:bg-orange-50 disabled:opacity-50`}>{busy ? 'Updating…' : 'Suspend'}</button>
        <button disabled={busy} onClick={() => void updateAgentStatus(agent, 'archived')} className={`${buttonBase} rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50`}>Archive</button>
      </>}
      {agent.status === 'suspended' && <>
        <button disabled={busy} onClick={() => void updateAgentStatus(agent, 'active')} className={`${buttonBase} rounded-xl bg-[#00A87D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#008A66] disabled:opacity-50`}>{busy ? 'Updating…' : 'Reactivate'}</button>
        <button disabled={busy} onClick={() => void updateAgentStatus(agent, 'archived')} className={`${buttonBase} rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50`}>Archive</button>
      </>}
      {agent.status === 'archived' && <span className="text-xs text-[#929D98]">No further status changes available</span>}
    </div>
  }

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#101B1B]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[260px] shrink-0 border-r border-[#E8EDE8] bg-white lg:flex lg:flex-col">
          <div className="flex h-[82px] items-center gap-3 border-b border-[#E8EDE8] px-7"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00A87D] text-white"><Bot size={22} /></div><div><h1 className="text-lg font-extrabold">MandateFlow</h1><p className="text-[10px] font-bold uppercase tracking-[2px] text-[#929D98]">Administration</p></div></div>
          <div className="px-5 py-7"><p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-[#929D98]">Workspace</p><nav className="space-y-2"><Link to="/admin" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#586461] hover:bg-[#F5F8F5]"><LayoutDashboard size={18} />Dashboard</Link><Link to="/admin/verification" className="flex items-center gap-3 rounded-xl bg-[#E6F8F1] px-4 py-3 text-sm font-semibold text-[#008A66]"><ShieldCheck size={18} />Agent Management{counts.draft > 0 && <span className="ml-auto rounded-full bg-[#00A87D] px-2 py-0.5 text-[10px] font-bold text-white">{counts.draft}</span>}</Link><Link to="/dashboard" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#586461] hover:bg-[#F5F8F5]"><Users size={18} />User Dashboard</Link></nav></div>
          <div className="mt-auto border-t border-[#E8EDE8] p-5"><div className="rounded-2xl bg-[#F5F8F5] p-4"><div className="flex items-center gap-2"><ShieldCheck size={18} className="text-[#00A87D]" /><span className="text-xs font-bold">Agent Management</span></div><p className="mt-3 text-xs leading-5 text-[#929D98]">Review and manage agent lifecycle status using the protected admin API.</p><span className="mt-3 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Connected admin API</span></div></div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="flex min-h-[82px] items-center justify-between border-b border-[#E8EDE8] bg-white px-5 py-4 sm:px-8 lg:px-10"><div><Link to="/admin" className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-[#929D98] hover:text-[#00A87D]"><ArrowLeft size={13} />Back to dashboard</Link><h2 className="text-lg font-bold sm:text-xl">Agent Management</h2></div><button onClick={() => void loadAgents()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDE8] px-3 py-2.5 text-xs font-bold text-[#586461] hover:bg-[#F5F8F5] disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Refresh</button></header>
          <div className="mx-auto max-w-[1400px] space-y-7 p-5 sm:p-8 lg:p-10">
            <section><div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E6F8F1] px-3 py-1.5 text-[11px] font-bold text-[#008A66]"><ShieldCheck size={14} />TRUST & PLATFORM OPERATIONS</div><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Manage agent submissions</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#929D98]">Review all agent records and control their status. Approving a draft activates it, marks it verified and makes it discoverable. Suspended agents can be reactivated; archived agents are terminal under the current API.</p></section>

            {error && <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
            {feedback && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-[#BCEBD9] bg-[#E6F8F1] px-4 py-3 text-sm text-[#008A66]"><span className="flex items-center gap-2"><CheckCircle2 size={17} />{feedback}</span><button onClick={() => setFeedback('')} aria-label="Dismiss notification"><X size={16} /></button></div>}

            <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">{tabs.map((tab, index) => { const value = counts[tab.value]; const Icon = tab.value === 'all' ? Bot : tab.value === 'draft' ? Clock3 : tab.value === 'active' ? CheckCircle2 : tab.value === 'suspended' ? AlertCircle : Archive; return <motion.button key={tab.value} onClick={() => setActiveTab(tab.value)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className={`rounded-2xl border p-4 text-left transition ${activeTab === tab.value ? 'border-[#00A87D] bg-[#E6F8F1]' : 'border-[#E8EDE8] bg-white hover:border-[#BCEBD9]'}`}><div className="flex items-center justify-between gap-2"><Icon size={18} className={activeTab === tab.value ? 'text-[#008A66]' : 'text-[#929D98]'} /><span className="text-2xl font-extrabold">{loading ? '—' : value}</span></div><p className="mt-3 text-xs font-semibold text-[#586461]">{tab.label}</p></motion.button> })}</section>

            <section className="overflow-hidden rounded-2xl border border-[#E8EDE8] bg-white">
              <div className="space-y-5 border-b border-[#E8EDE8] p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">Agent records</h3><p className="mt-1 text-xs text-[#929D98]">Data from GET /api/v1/admin/agents</p></div><span className="rounded-full bg-[#F5F8F5] px-3 py-1.5 text-xs font-semibold text-[#586461]">{filteredAgents.length} results</span></div><div className="flex flex-col justify-between gap-4 md:flex-row md:items-center"><div className="flex flex-wrap gap-2">{tabs.map(tab => <button key={tab.value} onClick={() => setActiveTab(tab.value)} className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition ${activeTab === tab.value ? 'bg-[#101B1B] text-white' : 'bg-[#F5F8F5] text-[#586461] hover:bg-[#E6F8F1]'}`}>{tab.label}<span className="ml-2 opacity-70">{counts[tab.value]}</span></button>)}</div><div className="relative w-full md:max-w-[300px]"><Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#929D98]" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, category or ID…" className="w-full rounded-xl border border-[#E8EDE8] bg-white py-3 pl-10 pr-4 text-sm outline-none transition placeholder:text-[#A8B1AC] focus:border-[#00A87D]" /></div></div></div>

              {loading ? <div className="flex items-center justify-center gap-3 p-14 text-sm text-[#929D98]"><RefreshCw size={17} className="animate-spin" />Loading agents from server…</div> : filteredAgents.length ? <div className="divide-y divide-[#E8EDE8]">{filteredAgents.map((agent, index) => <motion.div key={agent.agentId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.02, 0.2) }} className="flex min-w-0 flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:px-6"><div className="flex min-w-0 items-start gap-4"><div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#E6F8F1] text-[#008A66]">{agent.avatarUrl ? <img src={agent.avatarUrl} alt="" className="h-full w-full object-cover" /> : <Bot size={23} />}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="break-words text-sm font-bold">{agent.name}</h4><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusStyle[agent.status]}`}>{statusLabel[agent.status]}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${agent.verificationStatus === 'verified' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{agent.verificationStatus === 'verified' ? 'Verified' : agent.verificationStatus === 'pending' ? 'Verification pending' : 'Unverified'}</span></div><p className="mt-1 break-words text-xs text-[#586461]">{agent.category} · {agent.agentId}</p><p className="mt-2 text-[11px] text-[#929D98]">Registered {formatDate(agent.createdAt)} · {agent.isDiscoverable ? 'Discoverable' : 'Not discoverable'}</p></div></div><div className="flex flex-wrap items-center gap-2"><button onClick={() => setSelectedAgent(agent)} className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDE8] px-4 py-2.5 text-xs font-bold text-[#586461] transition hover:border-[#00A87D] hover:text-[#008A66]">View details<ArrowUpRight size={14} /></button>{actionButtons(agent)}</div></motion.div>)}</div> : <div className="flex flex-col items-center px-5 py-16 text-center"><div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5F8F5] text-[#929D98]"><Bot size={28} /></div><h3 className="mt-5 text-base font-bold">{search ? 'No matching agents found' : `No ${activeTab === 'all' ? '' : statusLabel[activeTab].toLowerCase() + ' '}agents`}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-[#929D98]">{search ? 'Try another search term.' : 'Agent records matching this status will appear here.'}</p></div>}
            </section>

            <div className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 p-4"><AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-600" /><p className="text-xs leading-5 text-amber-800">The backend currently supports activating, suspending and archiving agents. It does not expose a separate rejection status, a rejection-reason field, or a restore action for archived agents. The controls above intentionally reflect those API capabilities.</p></div>
          </div>
        </main>
      </div>

      {selectedAgent && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#101B1B]/60 p-4 backdrop-blur-sm"><motion.div initial={{ opacity: 0, y: 15, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"><div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E8EDE8] bg-white p-5 sm:px-7"><div><p className="text-xs font-semibold text-[#00A87D]">ADMIN AGENT RECORD</p><h3 className="mt-1 text-lg font-bold">{selectedAgent.name}</h3></div><button onClick={() => setSelectedAgent(null)} className="rounded-xl p-2 text-[#929D98] hover:bg-[#F5F8F5]" aria-label="Close details"><X size={20} /></button></div><div className="space-y-6 p-5 sm:p-7"><div className="flex items-start gap-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#E6F8F1] text-[#008A66]">{selectedAgent.avatarUrl ? <img src={selectedAgent.avatarUrl} alt="" className="h-full w-full object-cover" /> : <Bot size={28} />}</div><div className="min-w-0"><h4 className="break-words text-xl font-extrabold">{selectedAgent.name}</h4><p className="mt-1 text-sm text-[#586461]">{selectedAgent.category} · {selectedAgent.agentId}</p><div className="mt-3 flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${statusStyle[selectedAgent.status]}`}>{statusLabel[selectedAgent.status]}</span><span className="rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700">{selectedAgent.verificationStatus}</span></div></div></div>
        <div><p className="text-xs font-bold uppercase tracking-wider text-[#929D98]">Description</p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#586461]">{selectedAgent.description || 'No description provided.'}</p></div>
        <div><p className="text-xs font-bold uppercase tracking-wider text-[#929D98]">Service description</p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#586461]">{selectedAgent.serviceDescription || 'Not provided.'}</p></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><div className="rounded-xl bg-[#F7F9F7] p-4"><div className="flex items-center gap-2 text-[#929D98]"><FileText size={16} /><span className="text-xs font-semibold">Pricing</span></div><p className="mt-2 break-words text-sm font-bold">{selectedAgent.pricing?.amount} {selectedAgent.pricing?.token}</p><p className="mt-1 text-xs text-[#929D98]">{selectedAgent.pricing?.model} · Chain {selectedAgent.pricing?.chainId}</p></div><div className="rounded-xl bg-[#F7F9F7] p-4"><div className="flex items-center gap-2 text-[#929D98]"><ShieldCheck size={16} /><span className="text-xs font-semibold">Marketplace access</span></div><p className="mt-2 text-sm font-bold">{selectedAgent.isDiscoverable ? 'Discoverable' : 'Not discoverable'}</p><p className="mt-1 text-xs text-[#929D98]">Created {formatDate(selectedAgent.createdAt)}</p></div></div>
        <div><p className="text-xs font-bold uppercase tracking-wider text-[#929D98]">Capabilities</p>{selectedAgent.capabilities?.length ? <div className="mt-3 flex flex-wrap gap-2">{selectedAgent.capabilities.map(capability => <span key={capability} className="rounded-lg bg-[#E6F8F1] px-3 py-2 text-xs font-semibold text-[#008A66]">{capability}</span>)}</div> : <p className="mt-2 text-sm text-[#929D98]">No capabilities submitted.</p>}</div>
        <div className="space-y-3"><p className="text-xs font-bold uppercase tracking-wider text-[#929D98]">Technical information</p><div className="rounded-xl border border-[#E8EDE8] p-4"><div className="flex items-center gap-2 text-xs font-bold"><Globe size={15} className="text-[#00A87D]" />Agent endpoint</div>{selectedAgent.endpointUrl ? <a href={selectedAgent.endpointUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-start gap-2 break-all text-sm text-[#008A66] hover:underline">{selectedAgent.endpointUrl}<ExternalLink size={14} className="mt-0.5 shrink-0" /></a> : <p className="mt-2 text-sm text-[#929D98]">No endpoint provided.</p>}</div><div className="rounded-xl border border-[#E8EDE8] p-4"><p className="text-xs font-bold">Agent slug</p><p className="mt-2 break-all text-sm text-[#586461]">{selectedAgent.slug}</p></div></div>
        {actionButtons(selectedAgent, true)}</div></motion.div></div>}
    </div>
  )
}

export default AdminVerificationPage
