'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Bell, Clock, Mail, Calendar } from 'lucide-react'
import { jobWatcherApi, NotificationPreference } from '../../../lib/job-watcher-api'

const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Phoenix',
  'America/Anchorage',
  'Pacific/Honolulu',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
  'UTC',
]

export default function NotificationSettingsPage() {
  const { data: prefs, isLoading } = useQuery({
    queryKey: ['job-notification-prefs'],
    queryFn: jobWatcherApi.getNotificationPreferences,
  })

  const [digestTime, setDigestTime] = useState('09:00')
  const [timezone, setTimezone] = useState('America/New_York')
  const [emailEnabled, setEmailEnabled] = useState(true)
  const [digestEmail, setDigestEmail] = useState('')
  const [frequency, setFrequency] = useState<'DAILY' | 'WEEKDAYS' | 'WEEKLY'>('DAILY')
  const [minNewJobs, setMinNewJobs] = useState(1)

  useEffect(() => {
    if (!prefs) return
    setDigestTime(prefs.digestTime)
    setTimezone(prefs.timezone)
    setEmailEnabled(prefs.emailEnabled)
    setDigestEmail(prefs.digestEmail ?? '')
    setFrequency(prefs.frequency as 'DAILY' | 'WEEKDAYS' | 'WEEKLY')
    setMinNewJobs(prefs.minNewJobs)
  }, [prefs])

  const saveMutation = useMutation({
    mutationFn: () =>
      jobWatcherApi.upsertNotificationPreferences({
        digestTime,
        timezone,
        emailEnabled,
        digestEmail: digestEmail.trim() || undefined,
        frequency,
        minNewJobs,
      }),
    onSuccess: () => toast.success('Notification preferences saved'),
    onError: () => toast.error('Failed to save preferences'),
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
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-5">
          <div className="flex items-center gap-3">
            <Link href="/job-watcher" className="text-gray-400 hover:text-gray-600 transition">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-indigo-600" />
              <h1 className="text-lg font-semibold text-gray-900">Notification Settings</h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">

        {/* Email Digest */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Mail className="w-4 h-4 text-indigo-500" />
            Email Digest
          </h2>
          <div className="space-y-4">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <div className="text-sm font-medium text-gray-700">Enable email notifications</div>
                <div className="text-xs text-gray-400">Receive a daily digest of new job listings</div>
              </div>
              <button
                type="button"
                onClick={() => setEmailEnabled(!emailEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                  emailEnabled ? 'bg-indigo-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    emailEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>

            {emailEnabled && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Digest email address
                </label>
                <input
                  type="email"
                  value={digestEmail}
                  onChange={(e) => setDigestEmail(e.target.value)}
                  placeholder="Leave blank to use your account email"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Schedule */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            Schedule
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Delivery time</label>
                <input
                  type="time"
                  value={digestTime}
                  onChange={(e) => setDigestTime(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Timezone</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
            </div>

            {digestTime && timezone && (
              <p className="text-xs text-indigo-600 bg-indigo-50 px-3 py-2 rounded-lg">
                ✓ You'll receive your daily digest at <strong>{digestTime}</strong>{' '}
                <strong>{timezone.replace(/_/g, ' ')}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Frequency */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-500" />
            Frequency
          </h2>
          <div className="space-y-3">
            {(
              [
                {
                  value: 'DAILY',
                  label: 'Every day',
                  desc: 'Get a digest 7 days a week',
                },
                {
                  value: 'WEEKDAYS',
                  label: 'Weekdays only',
                  desc: 'Monday through Friday only',
                },
                {
                  value: 'WEEKLY',
                  label: 'Once a week',
                  desc: 'Every Monday morning',
                },
              ] as { value: 'DAILY' | 'WEEKDAYS' | 'WEEKLY'; label: string; desc: string }[]
            ).map(({ value, label, desc }) => (
              <label
                key={value}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition ${
                  frequency === value
                    ? 'border-indigo-500 bg-indigo-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="frequency"
                  value={value}
                  checked={frequency === value}
                  onChange={() => setFrequency(value)}
                  className="text-indigo-600"
                />
                <div>
                  <div className="text-sm font-medium text-gray-900">{label}</div>
                  <div className="text-xs text-gray-500">{desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Threshold */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-1">Send threshold</h2>
          <p className="text-xs text-gray-500 mb-4">
            Only send a digest if at least this many new jobs were found.
          </p>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={0}
              max={20}
              value={minNewJobs}
              onChange={(e) => setMinNewJobs(Number(e.target.value))}
              className="flex-1 accent-indigo-600"
            />
            <span className="text-sm font-semibold text-gray-900 w-12 text-center">
              {minNewJobs === 0 ? 'Always' : `≥${minNewJobs}`}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {minNewJobs === 0
              ? 'Digest will be sent every day regardless of new jobs'
              : `Digest is sent only if at least ${minNewJobs} new job${minNewJobs > 1 ? 's' : ''} found`}
          </p>
        </div>

        {/* Last sent info */}
        {prefs?.lastSentAt && (
          <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">
            ✓ Last digest sent:{' '}
            {new Date(prefs.lastSentAt).toLocaleString('en-US', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </div>
        )}

        {/* Save */}
        <div className="flex items-center justify-end gap-3">
          <Link
            href="/job-watcher"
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
            {saveMutation.isPending ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  )
}
