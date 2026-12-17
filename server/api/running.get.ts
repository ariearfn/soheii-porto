// Live running stats from the Strava API, cached for 15 minutes so a busy
// page stays well inside Strava's rate limit (100 requests / 15 min).

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000 // UTC+7, no daylight saving

interface StravaActivity {
  sport_type: string
  distance: number
}

interface StravaStats {
  ytd_run_totals: { count: number; distance: number }
  all_run_totals: { count: number; distance: number }
}

export interface RunningStats {
  /** null when the token lacks the activity:read scope */
  week: { km: number; runs: number } | null
  year: { km: number; runs: number }
  allTime: { km: number; runs: number }
  updatedAt: string
}

/** Monday 00:00 of the current week in Jakarta, as a Unix timestamp. */
function startOfWeekJakarta(now = new Date()): number {
  const local = new Date(now.getTime() + JAKARTA_OFFSET_MS)
  const daysSinceMonday = (local.getUTCDay() + 6) % 7
  const mondayLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysSinceMonday)
  return Math.floor((mondayLocal - JAKARTA_OFFSET_MS) / 1000)
}

const toKm = (meters: number) => Math.round(meters / 100) / 10

export default defineCachedEventHandler(
  async (): Promise<RunningStats> => {
    const athleteId = await getStravaAthleteId()

    const [activities, stats] = await Promise.all([
      // Listing activities needs the activity:read scope; totals don't.
      stravaGet<StravaActivity[]>('/athlete/activities', { after: startOfWeekJakarta(), per_page: 100 }).catch(
        (error) => {
          if (error?.statusCode === 401) return null
          throw error
        },
      ),
      stravaGet<StravaStats>(`/athletes/${athleteId}/stats`),
    ])

    const weekRuns = activities?.filter((a) => RUN_TYPES.has(a.sport_type))

    return {
      week: weekRuns
        ? { km: toKm(weekRuns.reduce((sum, a) => sum + a.distance, 0)), runs: weekRuns.length }
        : null,
      year: { km: toKm(stats.ytd_run_totals.distance), runs: stats.ytd_run_totals.count },
      allTime: { km: toKm(stats.all_run_totals.distance), runs: stats.all_run_totals.count },
      updatedAt: new Date().toISOString(),
    }
  },
  { name: 'strava-running', maxAge: 60 * 15, swr: true },
)
