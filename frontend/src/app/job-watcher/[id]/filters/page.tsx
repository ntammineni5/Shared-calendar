'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Plus, X, SlidersHorizontal } from 'lucide-react'
import {
  jobWatcherApi,
  JobFilter,
  WorkplaceType,
  VisaSponsorship,
  ExperienceLevel,
} from '../../../../lib/job-watcher-api'

// ── Helper components ─────────────────────────────────────────────────────────

function TagInput({
  label,
  hint,
  tags,
  onChange,
  placeholder,
}: {
  label: string
  hint?: string
  tags: string[]
  onChange: (tags: string[]) => void
  placeholder: string
}) {
  const [input, setInput] = useState('')

  const add = () => {
    const val = input.trim()
    if (val && !tags.includes(val)) onChange([...tags, val])
    setInput('')
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {hint && <p className="text-xs text-gray-400 mb-2">{hint}</p>}
      <div className="flex gap-2 mb-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="button"
          onClick={add}
          className="px-3 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 transition"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full"
            >
              {tag}
              <button type="button" onClick={() => onChange(tags.filter((t) => t !== tag))}>
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border shadow-sm p-6">
      <h2 className="text-sm font-semibold text-gray-900 mb-4">{title}</h2>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function FilterConfigPage() {
  const params = useParams()
  const router = useRouter()
  const watchlistId = params.id as string

  const { data: watchlist } = useQuery({
    queryKey: ['job-watchlist', watchlistId],
    queryFn: () => jobWatcherApi.getWatchlist(watchlistId),
  })

  const existingFilter = watchlist?.filters

  // Local filter state
  const [locations, setLocations] = useState<string[]>([])
  const [remoteOnly, setRemoteOnly] = useState(false)
  const [workplaceType, setWorkplaceType] = useState<WorkplaceType>('ANY')
  const [minSalary, setMinSalary] = useState<string>('')
  const [maxSalary, setMaxSalary] = useState<string>('')
  const [currency, setCurrency] = useState('USD')
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('ANY')
  const [visaSponsorship, setVisaSponsorship] = useState<VisaSponsorship>('ANY')
  const [requireH1b, setRequireH1b] = useState(false)
  const [isFullTime, setIsFullTime] = useState(true)
  const [isPartTime, setIsPartTime] = useState(false)
  const [isContract, setIsContract] = useState(false)
  const [isInternship, setIsInternship] = useState(false)
  const [requiredSkills, setRequiredSkills] = useState<string[]>([])
  const [excludedSkills, setExcludedSkills] = useState<string[]>([])
  const [excludedCompanies, setExcludedCompanies] = useState<string[]>([])
  const [targetCompanies, setTargetCompanies] = useState<string[]>([])
  const [postedWithinDays, setPostedWithinDays] = useState(7)

  // Seed form from existing filter when loaded
  useEffect(() => {
    if (!existingFilter) return
    setLocations(existingFilter.locations ?? [])
    setRemoteOnly(existingFilter.remoteOnly)
    setWorkplaceType(existingFilter.workplaceType)
    setMinSalary(existingFilter.minSalary ? String(existingFilter.minSalary) : '')
    setMaxSalary(existingFilter.maxSalary ? String(existingFilter.maxSalary) : '')
    setCurrency(existingFilter.currency)
    setExperienceLevel(existingFilter.experienceLevel)
    setVisaSponsorship(existingFilter.visaSponsorship)
    setRequireH1b(existingFilter.requireH1b)
    setIsFullTime(existingFilter.isFullTime)
    setIsPartTime(existingFilter.isPartTime)
    setIsContract(existingFilter.isContract)
    setIsInternship(existingFilter.isInternship)
    setRequiredSkills(existingFilter.requiredSkills ?? [])
    setExcludedSkills(existingFilter.excludedSkills ?? [])
    setExcludedCompanies(existingFilter.excludedCompanies ?? [])
    setTargetCompanies(existingFilter.targetCompanies ?? [])
    setPostedWithinDays(existingFilter.postedWithinDays)
  }, [existingFilter])

  const saveMutation = useMutation({
    mutationFn: () =>
      jobWatcherApi.upsertFilter(watchlistId, {
        locations,
        remoteOnly,
        workplaceType,
        minSalary: minSalary ? parseInt(minSalary) : undefined,
        maxSalary: maxSalary ? parseInt(maxSalary) : undefined,
        currency,
        experienceLevel,
        visaSponsorship,
        requireH1b,
        isFullTime,
        isPartTime,
        isContract,
        isInternship,
        requiredSkills,
        excludedSkills,
        excludedCompanies,
        targetCompanies,
        postedWithinDays,
      }),
    onSuccess: () => {
      toast.success('Filters saved')
      router.push(`/job-watcher/${watchlistId}`)
    },
    onError: () => toast.error('Failed to save filters'),
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-5">
          <div className="flex items-center gap-3">
            <Link
              href={`/job-watcher/${watchlistId}`}
              className="text-gray-400 hover:text-gray-600 transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-indigo-600" />
              <h1 className="text-lg font-semibold text-gray-900">
                Filters — {watchlist?.name}
              </h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">

        {/* Location & Workplace */}
        <SectionCard title="Location & Workplace">
          <TagInput
            label="Locations"
            hint="Leave empty to search everywhere"
            tags={locations}
            onChange={setLocations}
            placeholder="e.g., New York, NY · San Francisco, CA"
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Workplace Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['ANY', 'REMOTE', 'HYBRID', 'ONSITE'] as WorkplaceType[]).map((type) => (
                <label
                  key={type}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer text-sm transition ${
                    workplaceType === type
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="workplaceType"
                    value={type}
                    checked={workplaceType === type}
                    onChange={() => setWorkplaceType(type)}
                    className="sr-only"
                  />
                  {type === 'ANY' ? 'Any' : type === 'REMOTE' ? '🏠 Remote' : type === 'HYBRID' ? '🔄 Hybrid' : '🏢 Onsite'}
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(e) => setRemoteOnly(e.target.checked)}
              className="rounded text-indigo-600 w-4 h-4"
            />
            <div>
              <div className="text-sm font-medium text-gray-700">Remote only</div>
              <div className="text-xs text-gray-400">Strictly filter out non-remote listings</div>
            </div>
          </label>
        </SectionCard>

        {/* Salary */}
        <SectionCard title="Salary Range">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Min Salary (annual)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  value={minSalary}
                  onChange={(e) => setMinSalary(e.target.value)}
                  placeholder="80,000"
                  className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Salary (annual)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  value={maxSalary}
                  onChange={(e) => setMaxSalary(e.target.value)}
                  placeholder="200,000"
                  className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-400">
            Jobs without listed salaries will still appear unless you set a minimum.
          </p>
        </SectionCard>

        {/* Experience Level */}
        <SectionCard title="Experience Level">
          <div className="grid grid-cols-3 gap-2">
            {(
              ['ANY', 'INTERNSHIP', 'ENTRY', 'MID', 'SENIOR', 'LEAD', 'EXECUTIVE'] as ExperienceLevel[]
            ).map((lvl) => (
              <label
                key={lvl}
                className={`flex items-center justify-center px-3 py-2 rounded-lg border cursor-pointer text-sm transition ${
                  experienceLevel === lvl
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="experienceLevel"
                  value={lvl}
                  checked={experienceLevel === lvl}
                  onChange={() => setExperienceLevel(lvl)}
                  className="sr-only"
                />
                {lvl === 'ANY' ? 'Any' : lvl.charAt(0) + lvl.slice(1).toLowerCase()}
              </label>
            ))}
          </div>
        </SectionCard>

        {/* Visa / Work Auth */}
        <SectionCard title="Visa & Work Authorization">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Visa Sponsorship</label>
            <div className="space-y-2">
              {(
                [
                  { value: 'ANY', label: 'Any — show all jobs regardless of sponsorship' },
                  { value: 'REQUIRED', label: 'Required — only show jobs that sponsor visas' },
                  { value: 'NOT_NEEDED', label: "Not needed — I'm already authorized" },
                ] as { value: VisaSponsorship; label: string }[]
              ).map(({ value, label }) => (
                <label key={value} className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visaSponsorship"
                    value={value}
                    checked={visaSponsorship === value}
                    onChange={() => setVisaSponsorship(value)}
                    className="mt-0.5 text-indigo-600"
                  />
                  <span className="text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={requireH1b}
              onChange={(e) => setRequireH1b(e.target.checked)}
              className="rounded text-indigo-600 w-4 h-4"
            />
            <div>
              <div className="text-sm font-medium text-gray-700">H-1B sponsorship specifically</div>
              <div className="text-xs text-gray-400">Only show jobs that explicitly mention H-1B</div>
            </div>
          </label>
        </SectionCard>

        {/* Job Types */}
        <SectionCard title="Job Type">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Full-Time', state: isFullTime, setter: setIsFullTime },
              { label: 'Part-Time', state: isPartTime, setter: setIsPartTime },
              { label: 'Contract', state: isContract, setter: setIsContract },
              { label: 'Internship', state: isInternship, setter: setIsInternship },
            ].map(({ label, state, setter }) => (
              <label key={label} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state}
                  onChange={(e) => setter(e.target.checked)}
                  className="rounded text-indigo-600 w-4 h-4"
                />
                <span className="text-sm text-gray-700">{label}</span>
              </label>
            ))}
          </div>
        </SectionCard>

        {/* Skills */}
        <SectionCard title="Skills & Requirements">
          <TagInput
            label="Required Skills (must match)"
            hint="Jobs missing ALL of these will score lower or be filtered out"
            tags={requiredSkills}
            onChange={setRequiredSkills}
            placeholder="e.g., Python · AWS · Kubernetes"
          />
          <TagInput
            label="Excluded Skills (must NOT have)"
            hint="Jobs mentioning any of these will be hidden"
            tags={excludedSkills}
            onChange={setExcludedSkills}
            placeholder="e.g., PHP · COBOL · SAP"
          />
        </SectionCard>

        {/* Companies */}
        <SectionCard title="Company Filters">
          <TagInput
            label="Target Companies (only show these)"
            hint="If set, only listings from these companies will appear"
            tags={targetCompanies}
            onChange={setTargetCompanies}
            placeholder="e.g., Google · Stripe · Airbnb"
          />
          <TagInput
            label="Excluded Companies"
            hint="Listings from these companies will be hidden"
            tags={excludedCompanies}
            onChange={setExcludedCompanies}
            placeholder="e.g., Company Inc"
          />
        </SectionCard>

        {/* Recency */}
        <SectionCard title="Posting Recency">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Show jobs posted within
            </label>
            <select
              value={postedWithinDays}
              onChange={(e) => setPostedWithinDays(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value={0}>Any time</option>
              <option value={1}>Last 24 hours</option>
              <option value={3}>Last 3 days</option>
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 2 weeks</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>
        </SectionCard>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3">
          <Link
            href={`/job-watcher/${watchlistId}`}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Filters'}
          </button>
        </div>
      </div>
    </div>
  )
}
