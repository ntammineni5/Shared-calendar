'use client'

import { useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  ArrowLeft,
  RefreshCw,
  SlidersHorizontal,
  Bookmark,
  BookmarkCheck,
  EyeOff,
  ExternalLink,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import {
  jobWatcherApi,
  JobListing,
  WorkplaceType,
  ExperienceLevel,
  JobBoardSource,
  ListingsQueryParams,
} from '../../../lib/job-watcher-api'

const WORKPLACE_LABELS: Record<WorkplaceType, string> = {
  REMOTE: '🏠 Remote',
  HYBRID: '🔄 Hybrid',
  ONSITE: '🏢 Onsite',
  ANY: '',
}

const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  INTERNSHIP: 'Internship',
  ENTRY: 'Entry Level',
  MID: 'Mid Level',
  SENIOR: 'Senior',
  LEAD: 'Lead',
  EXECUTIVE: 'Executive',
  ANY: '',
}

const SOURCE_LABELS: Record<JobBoardSource, string> = {
  INDEED: 'Indeed',
  LINKEDIN: 'LinkedIn',
  GLASSDOOR: 'Glassdoor',
  REMOTEOK: 'RemoteOK',
  WEWORKREMOTELY: 'WeWorkRemotely',
  BUILTIN: 'Built In',
}

export default function WatchlistDetailPage() {
  const params = useParams()
  const watchlistId = params.id as string
  const queryClient = useQueryClient()

  const [showFilters, setShowFilters] = useState(false)
  const [queryParams, setQueryParams] = useState<ListingsQueryParams>({
    page: 1,
    limit: 20,
    sortBy: 'matchScore',
  })

  const { data: watchlist } = useQuery({
    queryKey: ['job-watchlist', watchlistId],
    queryFn: () => jobWatcherApi.getWatchlist(watchlistId),
  })

  const { data: listings, isLoading } = useQuery({
    queryKey: ['job-listings', watchlistId, queryParams],
    queryFn: () => jobWatcherApi.getListings(watchlistId, queryParams),
  })

  const scrapeMutation = useMutation({
    mutationFn: () => jobWatcherApi.triggerScrape(watchlistId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['job-listings', watchlistId] })
      toast.success(`Found ${data.newJobs} new job${data.newJobs !== 1 ? 's' : ''}`)
    },
    onError: () => toast.error('Scrape failed'),
  })

  const saveMutation = useMutation({
    mutationFn: (listingId: string) => jobWatcherApi.saveListing(watchlistId, listingId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job-listings', watchlistId] }),
  })

  const hideMutation = useMutation({
    mutationFn: (listingId: string) => jobWatcherApi.hideListing(watchlistId, listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-listings', watchlistId] })
      toast.success('Listing hidden')
    },
  })

  const updateFilter = useCallback((key: keyof ListingsQueryParams, value: any) => {
    setQueryParams((prev) => ({ ...prev, [key]: value, page: 1 }))
  }, [])

  const totalPages = listings?.meta.totalPages ?? 1
  const currentPage = queryParams.page ?? 1

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/job-watcher" className="text-gray-400 hover:text-gray-600 transition shrink-0">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-gray-900 truncate">{watchlist?.name}</h1>
                <p className="text-sm text-gray-500">
                  {listings?.meta.total ?? 0} listings · {watchlist?.keywords.join(', ')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/job-watcher/${watchlistId}/filters`}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Edit Filters
              </Link>
              <button
                onClick={() => scrapeMutation.mutate()}
                disabled={scrapeMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${scrapeMutation.isPending ? 'animate-spin' : ''}`} />
                {scrapeMutation.isPending ? 'Scanning...' : 'Scrape Now'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex gap-6">
          {/* Sidebar: Quick filters */}
          <div className="w-64 shrink-0 hidden lg:block">
            <QuickFilterPanel queryParams={queryParams} onChange={updateFilter} />
          </div>

          {/* Main content */}
          <div className="flex-1 min-w-0">
            {/* Toolbar */}
            <div className="flex items-center gap-3 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search jobs, companies..."
                  value={queryParams.search ?? ''}
                  onChange={(e) => updateFilter('search', e.target.value || undefined)}
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <select
                value={queryParams.sortBy ?? 'matchScore'}
                onChange={(e) => updateFilter('sortBy', e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="matchScore">Best Match</option>
                <option value="postedAt">Most Recent</option>
                <option value="salaryMax">Highest Salary</option>
              </select>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="lg:hidden flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
              >
                <Filter className="w-4 h-4" />
                Filters
              </button>
            </div>

            {/* Quick view tabs */}
            <div className="flex items-center gap-2 mb-4">
              {[
                { label: 'All', key: undefined },
                { label: '🆕 New', key: true as boolean | undefined },
                { label: '🔖 Saved', key: true as boolean | undefined },
              ].map(({ label }, idx) => {
                const isActive =
                  idx === 0
                    ? !queryParams.isNew && !queryParams.isSaved
                    : idx === 1
                      ? queryParams.isNew === true
                      : queryParams.isSaved === true
                return (
                  <button
                    key={label}
                    onClick={() => {
                      if (idx === 0) updateFilter('isNew', undefined), updateFilter('isSaved', undefined)
                      else if (idx === 1) updateFilter('isNew', true), updateFilter('isSaved', undefined)
                      else updateFilter('isSaved', true), updateFilter('isNew', undefined)
                    }}
                    className={`px-3 py-1.5 text-sm rounded-lg transition ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            {/* Job listings */}
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-28 bg-white rounded-xl border animate-pulse" />
                ))}
              </div>
            ) : listings?.data.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border">
                <p className="text-gray-500">No job listings found.</p>
                <button
                  onClick={() => scrapeMutation.mutate()}
                  className="mt-3 text-sm text-indigo-600 hover:text-indigo-700"
                >
                  Run a scrape to fetch jobs →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {listings?.data.map((job) => (
                  <JobListingCard
                    key={job.id}
                    job={job}
                    onSave={() => saveMutation.mutate(job.id)}
                    onHide={() => hideMutation.mutate(job.id)}
                  />
                ))}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <button
                      onClick={() => updateFilter('page', currentPage - 1)}
                      disabled={currentPage === 1}
                      className="p-2 rounded-lg border hover:bg-gray-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-sm text-gray-600">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      onClick={() => updateFilter('page', currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="p-2 rounded-lg border hover:bg-gray-50 disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function QuickFilterPanel({
  queryParams,
  onChange,
}: {
  queryParams: ListingsQueryParams
  onChange: (key: keyof ListingsQueryParams, value: any) => void
}) {
  return (
    <div className="bg-white rounded-xl border shadow-sm p-4 space-y-5 sticky top-4">
      <div>
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Workplace</h3>
        <div className="space-y-1">
          {(['ANY', 'REMOTE', 'HYBRID', 'ONSITE'] as WorkplaceType[]).map((type) => (
            <label key={type} className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 hover:text-gray-900">
              <input
                type="radio"
                name="workplace"
                checked={(queryParams.workplaceType ?? 'ANY') === type}
                onChange={() => onChange('workplaceType', type === 'ANY' ? undefined : type)}
                className="text-indigo-600"
              />
              {type === 'ANY' ? 'All types' : WORKPLACE_LABELS[type]}
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Experience</h3>
        <div className="space-y-1">
          {(['ANY', 'ENTRY', 'MID', 'SENIOR', 'EXECUTIVE'] as ExperienceLevel[]).map((lvl) => (
            <label key={lvl} className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
              <input
                type="radio"
                name="experience"
                checked={(queryParams.experienceLevel ?? 'ANY') === lvl}
                onChange={() => onChange('experienceLevel', lvl === 'ANY' ? undefined : lvl)}
                className="text-indigo-600"
              />
              {lvl === 'ANY' ? 'All levels' : EXPERIENCE_LABELS[lvl]}
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Min Salary</h3>
        <select
          value={queryParams.minSalary ?? ''}
          onChange={(e) => onChange('minSalary', e.target.value ? Number(e.target.value) : undefined)}
          className="w-full text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Any</option>
          <option value="50000">$50k+</option>
          <option value="80000">$80k+</option>
          <option value="100000">$100k+</option>
          <option value="150000">$150k+</option>
          <option value="200000">$200k+</option>
        </select>
      </div>

      <div>
        <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
          <input
            type="checkbox"
            checked={queryParams.sponsorsVisa === true}
            onChange={(e) => onChange('sponsorsVisa', e.target.checked ? true : undefined)}
            className="rounded text-indigo-600"
          />
          Visa sponsorship
        </label>
      </div>

      <div>
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Source</h3>
        <select
          value={queryParams.source ?? ''}
          onChange={(e) => onChange('source', e.target.value || undefined)}
          className="w-full text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All boards</option>
          {Object.entries(SOURCE_LABELS).map(([id, label]) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}

function JobListingCard({
  job,
  onSave,
  onHide,
}: {
  job: JobListing
  onSave: () => void
  onHide: () => void
}) {
  const salary =
    job.salaryMin && job.salaryMax
      ? `$${Math.round(job.salaryMin / 1000)}k – $${Math.round(job.salaryMax / 1000)}k`
      : job.salaryMax
        ? `Up to $${Math.round(job.salaryMax / 1000)}k`
        : job.salaryRaw || null

  const matchColor =
    job.matchScore >= 80
      ? 'text-green-600 bg-green-50'
      : job.matchScore >= 60
        ? 'text-amber-600 bg-amber-50'
        : 'text-gray-500 bg-gray-100'

  return (
    <div className={`bg-white rounded-xl border shadow-sm p-4 hover:shadow-md transition ${job.isNew ? 'border-l-4 border-l-indigo-400' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-base font-semibold text-gray-900 hover:text-indigo-600 transition line-clamp-1 flex items-center gap-1"
            >
              {job.title}
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-50" />
            </a>
            <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${matchColor}`}>
              {job.matchScore}%
            </span>
          </div>

          <div className="text-sm text-gray-600 mb-2">
            <span className="font-medium">{job.company}</span>
            {job.location && <span className="text-gray-400"> · {job.location}</span>}
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {job.workplaceType !== 'ANY' && (
              <Badge>{WORKPLACE_LABELS[job.workplaceType]}</Badge>
            )}
            {salary && <Badge>💰 {salary}</Badge>}
            {job.sponsorsH1b && <Badge className="bg-blue-50 text-blue-700">🌐 H1B</Badge>}
            {!job.sponsorsH1b && job.sponsorsVisa && <Badge className="bg-blue-50 text-blue-700">🌐 Visa OK</Badge>}
            {job.experienceLevel !== 'ANY' && (
              <Badge>{EXPERIENCE_LABELS[job.experienceLevel]}</Badge>
            )}
            {job.isContract && <Badge>Contract</Badge>}
            <Badge className="bg-gray-50 text-gray-500">{SOURCE_LABELS[job.source]}</Badge>
            {job.isNew && <Badge className="bg-indigo-50 text-indigo-600">New</Badge>}
          </div>

          {/* Skills */}
          {job.skills.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {job.skills.slice(0, 6).map((skill) => (
                <span key={skill} className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                  {skill}
                </span>
              ))}
              {job.skills.length > 6 && (
                <span className="text-xs text-gray-400">+{job.skills.length - 6} more</span>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-1 shrink-0">
          <button
            onClick={onSave}
            title={job.isSaved ? 'Unsave' : 'Save'}
            className={`p-1.5 rounded-lg transition ${
              job.isSaved ? 'text-indigo-600 bg-indigo-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
            }`}
          >
            {job.isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          </button>
          <button
            onClick={onHide}
            title="Hide this listing"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
          >
            <EyeOff className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Description snippet */}
      {job.description && (
        <p className="text-xs text-gray-500 mt-2 line-clamp-2">{job.description}</p>
      )}
    </div>
  )
}

function Badge({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-block text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 ${className}`}>
      {children}
    </span>
  )
}
