<script setup lang="ts">
const skills = [
  { group: 'Daily', items: ['Vue 3', 'Nuxt 4', 'TypeScript', 'Tailwind CSS', 'Nuxt UI', 'Pinia'] },
  { group: 'Backend', items: ['Nitro', 'NestJS', 'PostgreSQL', 'MySQL', 'Drizzle', 'Redis queues'] },
  { group: 'Shipping', items: ['Docker Compose', 'Caddy', 'Linux VPS', 'Vercel', 'Git'] },
  { group: 'Also', items: ['React Native', 'Vuetify', 'WordPress'] },
]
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
