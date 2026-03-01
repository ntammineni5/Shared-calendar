'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Briefcase,
  Plus,
  Search,
  Bell,
  RefreshCw,
  Eye,
  Bookmark,
  Trash2,
  ToggleLeft,
  ToggleRight,
  ChevronRight,
} from 'lucide-react'
import { jobWatcherApi, JobWatchlist } from '../../lib/job-watcher-api'

export default function JobWatcherDashboard() {
  const queryClient = useQueryClient()

  const { data: watchlists, isLoading } = useQuery({
    queryKey: ['job-watchlists'],
    queryFn: jobWatcherApi.getWatchlists,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => jobWatcherApi.deleteWatchlist(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-watchlists'] })
      toast.success('Watchlist deleted')
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      jobWatcherApi.updateWatchlist(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-watchlists'] })
    },
  })

  const scrapeMutation = useMutation({
    mutationFn: (id: string) => jobWatcherApi.triggerScrape(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['job-watchlists'] })
      toast.success(`Scrape complete: ${data.newJobs} new job${data.newJobs !== 1 ? 's' : ''} found`)
    },
    onError: () => toast.error('Scrape failed, please try again'),
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-600 rounded-lg p-2">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Job Market Watcher</h1>
                <p className="text-sm text-gray-500">
                  {watchlists?.length ?? 0} watchlist{watchlists?.length !== 1 ? 's' : ''} active
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/job-watcher/settings"
                className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
              >
                <Bell className="w-4 h-4" />
                Notifications
              </Link>
              <Link
                href="/job-watcher/new"
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition"
              >
                <Plus className="w-4 h-4" />
                New Watchlist
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {watchlists?.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-4">
            {watchlists?.map((watchlist) => (
              <WatchlistCard
                key={watchlist.id}
                watchlist={watchlist}
                onDelete={(id) => {
                  if (confirm('Delete this watchlist and all its job listings?')) {
                    deleteMutation.mutate(id)
                  }
                }}
                onToggle={(id, isActive) => toggleMutation.mutate({ id, isActive })}
                onScrape={(id) => scrapeMutation.mutate(id)}
                isScraping={scrapeMutation.isPending && scrapeMutation.variables === watchlist.id}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function WatchlistCard({
  watchlist,
  onDelete,
  onToggle,
  onScrape,
  isScraping,
}: {
  watchlist: JobWatchlist
  onDelete: (id: string) => void
  onToggle: (id: string, isActive: boolean) => void
  onScrape: (id: string) => void
  isScraping: boolean
}) {
  const totalListings = watchlist._count?.jobListings ?? 0
  const filters = watchlist.filters

  return (
    <div className={`bg-white rounded-xl border shadow-sm transition ${!watchlist.isActive ? 'opacity-60' : ''}`}>
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-base font-semibold text-gray-900 truncate">{watchlist.name}</h2>
              {!watchlist.isActive && (
                <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Paused</span>
              )}
            </div>
            {watchlist.description && (
              <p className="text-sm text-gray-500 mb-3">{watchlist.description}</p>
            )}

            {/* Keywords */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {watchlist.keywords.map((kw) => (
                <span key={kw} className="inline-flex items-center gap-1 text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded-full">
                  <Search className="w-3 h-3" />
                  {kw}
                </span>
              ))}
            </div>

            {/* Filter summary */}
            {filters && (
              <div className="flex flex-wrap gap-2 text-xs text-gray-500">
                {filters.workplaceType !== 'ANY' && (
                  <FilterBadge label={filters.workplaceType} />
                )}
                {filters.locations.length > 0 && (
                  <FilterBadge label={`📍 ${filters.locations.slice(0, 2).join(', ')}${filters.locations.length > 2 ? ` +${filters.locations.length - 2}` : ''}`} />
                )}
                {filters.minSalary && (
                  <FilterBadge label={`💰 $${Math.round(filters.minSalary / 1000)}k+`} />
                )}
                {filters.visaSponsorship === 'REQUIRED' && (
                  <FilterBadge label="🌐 Visa Sponsored" />
                )}
                {filters.experienceLevel !== 'ANY' && (
                  <FilterBadge label={filters.experienceLevel} />
                )}
                {filters.requiredSkills.length > 0 && (
                  <FilterBadge label={`${filters.requiredSkills.length} skill filter${filters.requiredSkills.length > 1 ? 's' : ''}`} />
                )}
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="text-2xl font-bold text-gray-900">{totalListings}</div>
            <div className="text-xs text-gray-500">listings</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onScrape(watchlist.id)}
              disabled={isScraping}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScraping ? 'animate-spin' : ''}`} />
              {isScraping ? 'Scanning...' : 'Scrape Now'}
            </button>
            <button
              onClick={() => onToggle(watchlist.id, !watchlist.isActive)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
            >
              {watchlist.isActive ? (
                <ToggleRight className="w-3.5 h-3.5 text-green-600" />
              ) : (
                <ToggleLeft className="w-3.5 h-3.5 text-gray-400" />
              )}
              {watchlist.isActive ? 'Active' : 'Paused'}
            </button>
            <button
              onClick={() => onDelete(watchlist.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <Link
            href={`/job-watcher/${watchlist.id}`}
            className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
          >
            View jobs
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}

function FilterBadge({ label }: { label: string }) {
  return (
    <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{label}</span>
  )
}

function EmptyState() {
  return (
    <div className="text-center py-20">
      <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-50 rounded-full mb-4">
        <Briefcase className="w-8 h-8 text-indigo-400" />
      </div>
      <h2 className="text-lg font-semibold text-gray-900 mb-2">No watchlists yet</h2>
      <p className="text-gray-500 mb-6 max-w-sm mx-auto">
        Create a job watchlist with keywords and filters. We'll scrape job boards daily and send you digests.
      </p>
      <Link
        href="/job-watcher/new"
        className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition"
      >
        <Plus className="w-4 h-4" />
        Create your first watchlist
      </Link>
    </div>
  )
}
