import { apiClient } from './api-client'

// ── Types ─────────────────────────────────────────────────────────────────────

export type WorkplaceType = 'REMOTE' | 'HYBRID' | 'ONSITE' | 'ANY'
export type VisaSponsorship = 'REQUIRED' | 'NOT_NEEDED' | 'ANY'
export type ExperienceLevel = 'INTERNSHIP' | 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD' | 'EXECUTIVE' | 'ANY'
export type JobBoardSource = 'INDEED' | 'LINKEDIN' | 'GLASSDOOR' | 'REMOTEOK' | 'WEWORKREMOTELY' | 'BUILTIN'

export interface JobFilter {
  id: string
  watchlistId: string
  locations: string[]
  remoteOnly: boolean
  workplaceType: WorkplaceType
  minSalary: number | null
  maxSalary: number | null
  currency: string
  experienceLevel: ExperienceLevel
  visaSponsorship: VisaSponsorship
  requireH1b: boolean
  isFullTime: boolean
  isPartTime: boolean
  isContract: boolean
  isInternship: boolean
  requiredSkills: string[]
  excludedSkills: string[]
  excludedCompanies: string[]
  targetCompanies: string[]
  postedWithinDays: number
}

export interface JobWatchlist {
  id: string
  userId: string
  name: string
  description: string | null
  keywords: string[]
  isActive: boolean
  sources: JobBoardSource[]
  filters: JobFilter | null
  createdAt: string
  updatedAt: string
  _count?: { jobListings: number }
}

export interface JobListing {
  id: string
  watchlistId: string
  title: string
  company: string
  location: string | null
  workplaceType: WorkplaceType
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string
  salaryRaw: string | null
  description: string | null
  experienceLevel: ExperienceLevel
  skills: string[]
  sponsorsVisa: boolean
  sponsorsH1b: boolean
  visaRaw: string | null
  isFullTime: boolean
  isContract: boolean
  source: JobBoardSource
  url: string
  postedAt: string | null
  isNew: boolean
  isSaved: boolean
  isHidden: boolean
  matchScore: number
  scrapedAt: string
}

export interface PaginatedListings {
  data: JobListing[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

export interface NotificationPreference {
  id?: string
  digestTime: string
  timezone: string
  emailEnabled: boolean
  digestEmail: string | null
  frequency: 'DAILY' | 'WEEKDAYS' | 'WEEKLY'
  minNewJobs: number
  lastSentAt?: string | null
}

export interface ListingsQueryParams {
  isNew?: boolean
  isSaved?: boolean
  workplaceType?: WorkplaceType
  experienceLevel?: ExperienceLevel
  source?: JobBoardSource
  minSalary?: number
  sponsorsVisa?: boolean
  search?: string
  page?: number
  limit?: number
  sortBy?: 'matchScore' | 'postedAt' | 'salaryMax'
}

// ── API Calls ─────────────────────────────────────────────────────────────────

export const jobWatcherApi = {
  // Watchlists
  getWatchlists: () =>
    apiClient.get<JobWatchlist[]>('/job-watcher/watchlists').then((r) => r.data),

  getWatchlist: (id: string) =>
    apiClient.get<JobWatchlist>(`/job-watcher/watchlists/${id}`).then((r) => r.data),

  createWatchlist: (data: {
    name: string
    description?: string
    keywords: string[]
    sources?: JobBoardSource[]
    isActive?: boolean
  }) =>
    apiClient.post<JobWatchlist>('/job-watcher/watchlists', data).then((r) => r.data),

  updateWatchlist: (id: string, data: Partial<JobWatchlist>) =>
    apiClient.patch<JobWatchlist>(`/job-watcher/watchlists/${id}`, data).then((r) => r.data),

  deleteWatchlist: (id: string) =>
    apiClient.delete(`/job-watcher/watchlists/${id}`),

  // Filters
  upsertFilter: (watchlistId: string, data: Partial<JobFilter>) =>
    apiClient
      .put<JobFilter>(`/job-watcher/watchlists/${watchlistId}/filters`, data)
      .then((r) => r.data),

  // Listings
  getListings: (watchlistId: string, params?: ListingsQueryParams) =>
    apiClient
      .get<PaginatedListings>(`/job-watcher/watchlists/${watchlistId}/listings`, { params })
      .then((r) => r.data),

  saveListing: (watchlistId: string, listingId: string) =>
    apiClient
      .patch<JobListing>(`/job-watcher/watchlists/${watchlistId}/listings/${listingId}/save`)
      .then((r) => r.data),

  hideListing: (watchlistId: string, listingId: string) =>
    apiClient.patch(`/job-watcher/watchlists/${watchlistId}/listings/${listingId}/hide`),

  markSeen: (watchlistId: string, listingId: string) =>
    apiClient.patch(`/job-watcher/watchlists/${watchlistId}/listings/${listingId}/seen`),

  triggerScrape: (watchlistId: string) =>
    apiClient
      .post<{ scraped: number; newJobs: number }>(
        `/job-watcher/watchlists/${watchlistId}/scrape`,
      )
      .then((r) => r.data),

  // Notification preferences
  getNotificationPreferences: () =>
    apiClient
      .get<NotificationPreference>('/job-watcher/notification-preferences')
      .then((r) => r.data),

  upsertNotificationPreferences: (data: Partial<NotificationPreference>) =>
    apiClient
      .put<NotificationPreference>('/job-watcher/notification-preferences', data)
      .then((r) => r.data),
}
