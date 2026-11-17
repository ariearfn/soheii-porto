<script setup lang="ts">
const jobs = [
  {
    role: 'Frontend Developer',
    company: 'PT Railink',
    period: '2024 — now',
    tasks: [
      'Build and maintain Nuxt applications for web, station vending machines and mobile, from scaffolding to deployment.',
      'Shipped the company SSO hub, a multi-branch POS ticketing system and an operations dashboard, all used daily across stations.',
      'Work with the backend team on API contracts and contribute to a React Native app for field operations.',
    ],
  },
  {
    role: 'Fullstack Web Programmer',
    company: 'TaraTech',
    period: '2023 — 2024',
    tasks: [
      'Built frontend modules for a hospital information system covering back-office and clinical workflows.',
      'Delivered client websites and company profiles in Nuxt and WordPress, from design handoff to launch.',
    ],
  },
]
</script>

<template>
  <section id="experience" class="mx-auto max-w-5xl px-6 pt-16 sm:pt-24">
    <div class="border-b border-foreground pb-3">
      <h2 class="text-sm font-semibold">Experience</h2>
    </div>

    <ol>
      <li
        v-for="job in jobs"
        :key="job.company"
        class="grid gap-4 border-b py-8 md:grid-cols-[15rem_1fr] md:gap-10"
      >
        <div>
          <p class="font-mono text-xs text-muted-foreground">{{ job.period }}</p>
          <h3 class="mt-2 font-semibold">{{ job.company }}</h3>
          <p class="text-sm text-muted-foreground">{{ job.role }}</p>
        </div>
        <ul class="max-w-2xl space-y-2.5">
          <li
            v-for="task in job.tasks"
            :key="task"
            class="grid grid-cols-[0.875rem_1fr] text-[15px] leading-relaxed text-muted-foreground"
          >
            <span aria-hidden="true" class="text-border">–</span>
            <span>{{ task }}</span>
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>
