'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import Link from 'next/link'
import { ArrowLeft, Plus, X, Briefcase } from 'lucide-react'
import { jobWatcherApi, JobBoardSource } from '../../../lib/job-watcher-api'

const ALL_SOURCES: { id: JobBoardSource; label: string; color: string }[] = [
  { id: 'INDEED', label: 'Indeed', color: 'bg-blue-100 text-blue-700' },
  { id: 'LINKEDIN', label: 'LinkedIn', color: 'bg-sky-100 text-sky-700' },
  { id: 'REMOTEOK', label: 'RemoteOK', color: 'bg-green-100 text-green-700' },
  { id: 'WEWORKREMOTELY', label: 'WeWorkRemotely', color: 'bg-orange-100 text-orange-700' },
  { id: 'GLASSDOOR', label: 'Glassdoor', color: 'bg-emerald-100 text-emerald-700' },
  { id: 'BUILTIN', label: 'Built In', color: 'bg-purple-100 text-purple-700' },
]

export default function NewWatchlistPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [keywords, setKeywords] = useState<string[]>([])
  const [sources, setSources] = useState<JobBoardSource[]>(['INDEED', 'LINKEDIN', 'REMOTEOK'])

  const createMutation = useMutation({
    mutationFn: jobWatcherApi.createWatchlist,
    onSuccess: (watchlist) => {
      toast.success('Watchlist created!')
      router.push(`/job-watcher/${watchlist.id}`)
    },
    onError: () => toast.error('Failed to create watchlist'),
  })

  const addKeyword = () => {
    const kw = keywordInput.trim()
    if (kw && !keywords.includes(kw)) {
      setKeywords([...keywords, kw])
      setKeywordInput('')
    }
  }

  const removeKeyword = (kw: string) => setKeywords(keywords.filter((k) => k !== kw))

  const toggleSource = (source: JobBoardSource) => {
    setSources((prev) =>
      prev.includes(source) ? prev.filter((s) => s !== source) : [...prev, source],
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return toast.error('Please enter a watchlist name')
    if (keywords.length === 0) return toast.error('Add at least one search keyword')
    if (sources.length === 0) return toast.error('Select at least one job board')

    createMutation.mutate({ name: name.trim(), description: description.trim() || undefined, keywords, sources })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-5">
          <div className="flex items-center gap-3">
            <Link href="/job-watcher" className="text-gray-400 hover:text-gray-600 transition">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-indigo-600" />
              <h1 className="text-lg font-semibold text-gray-900">New Job Watchlist</h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name */}
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Watchlist Details</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Senior Backend Engineer"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes about this watchlist..."
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
            </div>
          </div>

          {/* Keywords */}
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-1">Search Keywords</h2>
            <p className="text-xs text-gray-500 mb-4">
              Job titles or roles to search for. Each keyword will be searched separately on each selected job board.
            </p>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                placeholder="e.g., backend engineer, node.js developer"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={addKeyword}
                className="flex items-center gap-1 px-3 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            {keywords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {keywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1.5 text-sm bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full"
                  >
                    {kw}
                    <button type="button" onClick={() => removeKeyword(kw)}>
                      <X className="w-3.5 h-3.5 hover:text-indigo-900" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Job Boards */}
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-1">Job Boards</h2>
            <p className="text-xs text-gray-500 mb-4">Select which job boards to scrape for this watchlist.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_SOURCES.map((source) => {
                const selected = sources.includes(source.id)
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => toggleSource(source.id)}
                    className={`flex items-center justify-center px-3 py-2.5 rounded-lg border text-sm font-medium transition ${
                      selected
                        ? `${source.color} border-transparent`
                        : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {source.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3">
            <Link
              href="/job-watcher"
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Watchlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
