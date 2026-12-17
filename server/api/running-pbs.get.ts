// Current personal bests, worked out from Strava activities.
//
// Strava has no "all-time PBs" endpoint, but each detailed activity lists its
// best efforts (5k, 10k, Half-Marathon...) with pr_rank 1 when that effort was
// a PR at the time. The newest activity holding a rank-1 effort for a distance
// is therefore the current PB. Only runs with pr_count > 0 that are long
// enough to hold a still-missing distance are opened, newest first, a few at
// a time, until every distance is found.
//
// Cached for a day: a cold refresh costs a few list requests plus some
// activity lookups, so it must stay rare to respect Strava's rate limits.

const DISTANCES = [
  { key: '5k', effort: '5k', meters: 5000 },
  { key: '10k', effort: '10k', meters: 10000 },
  { key: 'half', effort: 'half-marathon', meters: 21097.5 },
] as const

// Allow for GPS rounding when deciding whether a run is long enough.
const LENGTH_TOLERANCE_M = 50

const MAX_DETAIL_LOOKUPS = 40
const CONCURRENCY = 5

interface SummaryActivity {
  id: number
  sport_type: string
  pr_count: number
  distance: number
  start_date: string
}

interface BestEffort {
  name: string
  elapsed_time: number
  pr_rank: number | null
  start_date_local: string
}

interface DetailedActivity {
  id: number
  best_efforts?: BestEffort[]
}

export interface PersonalBest {
  key: (typeof DISTANCES)[number]['key']
  seconds: number
  date: string
  activityId: number
}

export interface PersonalBests {
  pbs: PersonalBest[]
  updatedAt: string
}

async function listPrRuns(): Promise<SummaryActivity[]> {
  const runs: SummaryActivity[] = []
  for (let page = 1; page <= 10; page++) {
    const batch = await stravaGet<SummaryActivity[]>('/athlete/activities', { per_page: 200, page })
    runs.push(...batch.filter((a) => RUN_TYPES.has(a.sport_type) && a.pr_count > 0))
    if (batch.length < 200) break
  }
  return runs.sort((a, b) => b.start_date.localeCompare(a.start_date))
}

export default defineCachedEventHandler(
  async (): Promise<PersonalBests> => {
    const runs = await listPrRuns()
    const found = new Map<string, PersonalBest>()
    let lookups = 0

    while (runs.length && found.size < DISTANCES.length && lookups < MAX_DETAIL_LOOKUPS) {
      // Only runs long enough to contain a distance we haven't found yet.
      const shortest = Math.min(...DISTANCES.filter((d) => !found.has(d.key)).map((d) => d.meters))
      const batch: SummaryActivity[] = []
      while (runs.length && batch.length < Math.min(CONCURRENCY, MAX_DETAIL_LOOKUPS - lookups)) {
        const run = runs.shift()!
        if (run.distance >= shortest - LENGTH_TOLERANCE_M) batch.push(run)
      }
      if (!batch.length) break
      lookups += batch.length

      const details = await Promise.all(batch.map((a) => stravaGet<DetailedActivity>(`/activities/${a.id}`)))
      // Batches are newest first, so the first rank-1 effort seen per distance wins.
      for (const activity of details) {
        for (const { key, effort } of DISTANCES) {
          if (found.has(key)) continue
          const best = activity.best_efforts?.find((e) => e.name.toLowerCase() === effort && e.pr_rank === 1)
          if (best) {
            found.set(key, {
              key,
              seconds: best.elapsed_time,
              date: best.start_date_local.slice(0, 10),
              activityId: activity.id,
            })
          }
        }
      }
    }

    return {
      pbs: DISTANCES.flatMap(({ key }) => found.get(key) ?? []),
      updatedAt: new Date().toISOString(),
    }
  },
  { name: 'strava-pbs', maxAge: 60 * 60 * 24, swr: true },
)
