import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-6xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          Schedule Meetings
          <br />
          Effortlessly
        </h1>

        <p className="text-xl text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
          Production-ready calendar booking application with unguessable links,
          smart availability detection, and best-in-class user experience.
        </p>

        <div className="flex gap-4 justify-center">
          <Link
            href="/signup"
            className="px-8 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition"
          >
            Get Started
          </Link>
          <Link
            href="/login"
            className="px-8 py-3 border border-gray-300 dark:border-gray-700 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-gray-900 transition"
          >
            Sign In
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <div className="p-6 border border-gray-200 dark:border-gray-800 rounded-lg">
            <h3 className="font-semibold text-lg mb-2">🔗 Secure Links</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Unguessable booking links with token hashing, just like password storage
            </p>
          </div>
          <div className="p-6 border border-gray-200 dark:border-gray-800 rounded-lg">
            <h3 className="font-semibold text-lg mb-2">⚡ Smart Availability</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Automatic conflict detection with double-book prevention
            </p>
          </div>
          <div className="p-6 border border-gray-200 dark:border-gray-800 rounded-lg">
            <h3 className="font-semibold text-lg mb-2">🌍 Timezone-Aware</h3>
            <p className="text-gray-600 dark:text-gray-400">
              DST-safe scheduling with guest-local time display
            </p>
          </div>
        </div>

        <div className="mt-12 p-6 border-2 border-dashed border-indigo-200 rounded-xl bg-indigo-50/50 text-left">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-2xl">🔍</span>
            <h3 className="font-semibold text-lg text-indigo-900">Job Market Watcher</h3>
            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium">New</span>
          </div>
          <p className="text-gray-600 mb-4">
            Track job listings across Indeed, LinkedIn, RemoteOK & more. Filter by location, salary, visa sponsorship, remote/RTO, and experience. Get daily email digests at your preferred time.
          </p>
          <Link
            href="/job-watcher"
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition"
          >
            Open Job Watcher →
          </Link>
        </div>
      </div>
    </main>
  )
}
