<script setup lang="ts">
const skills = [
  { group: 'Daily', items: ['Vue 3', 'Nuxt 4', 'TypeScript', 'Tailwind CSS', 'Nuxt UI', 'Pinia'] },
  { group: 'Backend', items: ['Nitro', 'NestJS', 'PostgreSQL', 'MySQL', 'Drizzle', 'Redis queues'] },
  { group: 'Shipping', items: ['Docker Compose', 'Caddy', 'Linux VPS', 'Vercel', 'Git'] },
  { group: 'Also', items: ['React Native', 'Vuetify', 'WordPress'] },
]

// Strava's API has no all-time PR endpoint, so personal bests live here.
// Update them after a new PR.
const personalBests = [
  { label: '5K PB', time: '26:28' },
  { label: '10K PB', time: '57:26' },
  { label: 'Half marathon PB', time: '2:22:04' },
]

const { data: running } = useFetch('/api/running', { lazy: true, server: false })

const formatKm = (km: number) => `${km.toLocaleString('en-US', { maximumFractionDigits: 1 })} km`
</script>

<template>
  <section id="about" class="mx-auto max-w-5xl px-6 py-16 sm:py-24">
    <div class="border-b border-foreground pb-3">
      <h2 class="text-sm font-semibold">About</h2>
    </div>

    <div class="grid gap-10 pt-8 md:grid-cols-[15rem_1fr]">
      <div class="max-w-2xl md:col-start-2">
        <div class="space-y-4 text-[17px] leading-relaxed">
          <p>
            I started out on the frontend and still care most about it: forms that don't lose input, tables that
            stay fast with real data, and screens a counter clerk can use without training.
          </p>
          <p class="text-muted-foreground">
            My side projects pushed me further down the stack. I now write the API, the schema, the background
            jobs and the Compose file myself, and run them on a VPS I monitor with Pulse.
          </p>
          <p class="text-muted-foreground">
            Away from the keyboard I run long distances, on roads and trails. This year I ran the half marathon
            at both Jakim 2026 and JRF 2026, then the 30K at SLU 2026. Next on the calendar is the half marathon at BFI Run 2027.
          </p>
          <p class="text-muted-foreground">
            I also watch F1, follow the Premier League, and lose more Dota games than DotaMind would like.
          </p>
        </div>

        <div class="mt-10 border-t border-border pt-6">
          <div class="flex items-baseline justify-between gap-4">
            <h3 class="font-mono text-xs text-muted-foreground">Running</h3>
            <a
              href="https://www.strava.com/athletes/90366232"
              target="_blank"
              rel="noopener"
              class="font-mono text-xs text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
            >
              {{ running ? 'Live from Strava ↗' : 'Strava ↗' }}
            </a>
          </div>
          <dl class="mt-4 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">
            <template v-if="running">
              <div v-if="running.week">
                <dt class="text-[13px] text-muted-foreground">This week</dt>
                <dd class="mt-1 text-xl font-semibold tabular-nums">{{ formatKm(running.week.km) }}</dd>
                <dd class="text-[13px] text-muted-foreground">{{ running.week.runs }} {{ running.week.runs === 1 ? 'run' : 'runs' }}</dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">This year</dt>
                <dd class="mt-1 text-xl font-semibold tabular-nums">{{ formatKm(running.year.km) }}</dd>
                <dd class="text-[13px] text-muted-foreground">{{ running.year.runs }} runs</dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">All time</dt>
                <dd class="mt-1 text-xl font-semibold tabular-nums">{{ formatKm(running.allTime.km) }}</dd>
                <dd class="text-[13px] text-muted-foreground">{{ running.allTime.runs }} runs</dd>
              </div>
            </template>
            <div v-for="pb in personalBests" :key="pb.label">
              <dt class="text-[13px] text-muted-foreground">{{ pb.label }}</dt>
              <dd class="mt-1 text-xl font-semibold tabular-nums">{{ pb.time }}</dd>
            </div>
          </dl>
        </div>

        <dl class="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          <div v-for="skill in skills" :key="skill.group">
            <dt class="font-mono text-xs text-muted-foreground">{{ skill.group }}</dt>
            <dd class="mt-1.5 text-[15px] leading-relaxed">{{ skill.items.join(', ') }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>
