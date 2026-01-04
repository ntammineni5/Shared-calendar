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
      </div>
    </main>
  )
}
