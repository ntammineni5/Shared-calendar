'use client'

import { useState } from 'react'
import { DateTime } from 'luxon'
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TimeSlot {
  start: Date
  end: Date
}

interface SlotPickerProps {
  slots: TimeSlot[]
  onSelectSlot: (slot: TimeSlot) => void
  selectedSlot?: TimeSlot
  timezone: string
}

export function SlotPicker({ slots, onSelectSlot, selectedSlot, timezone }: SlotPickerProps) {
  const [currentDate, setCurrentDate] = useState(DateTime.now().setZone(timezone))

  // Group slots by date
  const slotsByDate = slots.reduce((acc, slot) => {
    const date = DateTime.fromJSDate(slot.start).setZone(timezone).toISODate()
    if (!acc[date]) acc[date] = []
    acc[date].push(slot)
    return acc
  }, {} as Record<string, TimeSlot[]>)

  const sortedDates = Object.keys(slotsByDate).sort()
  const daysToShow = sortedDates.slice(0, 7) // Show up to 7 days

  const goToPreviousWeek = () => {
    setCurrentDate(currentDate.minus({ days: 7 }))
  }

  const goToNextWeek = () => {
    setCurrentDate(currentDate.plus({ days: 7 }))
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={goToPreviousWeek}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-gray-500" />
          <span className="font-semibold">
            {currentDate.toFormat('MMMM yyyy')}
          </span>
        </div>

        <button
          onClick={goToNextWeek}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Timezone indicator */}
      <div className="text-sm text-gray-500 mb-4 text-center">
        Showing times in {timezone}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {daysToShow.map((dateStr) => {
          const date = DateTime.fromISO(dateStr, { zone: timezone })
          const daySlots = slotsByDate[dateStr]

          return (
            <div key={dateStr} className="border border-gray-200 dark:border-gray-800 rounded-lg p-4">
              <div className="font-semibold mb-3">
                {date.toFormat('EEE, MMM d')}
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {daySlots.map((slot) => {
                  const startTime = DateTime.fromJSDate(slot.start).setZone(timezone)
                  const isSelected = selectedSlot?.start === slot.start

                  return (
                    <button
                      key={slot.start.toISOString()}
                      onClick={() => onSelectSlot(slot)}
                      className={cn(
                        'w-full px-4 py-2 rounded-lg text-sm font-medium transition',
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-50 dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800'
                      )}
                    >
                      {startTime.toFormat('h:mm a')}
                    </button>
                  )
                })}
              </div>

              {daySlots.length === 0 && (
                <div className="text-sm text-gray-400 text-center py-4">
                  No slots available
                </div>
              )}
            </div>
          )
        })}
      </div>

      {daysToShow.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No available slots in the next 30 days
        </div>
      )}
    </div>
  )
}
