<script setup lang="ts">
import { projects, workProjects } from '~/data/projects'
</script>

<template>
  <section id="work" class="mx-auto max-w-5xl px-6 pb-16 sm:pb-24">
    <div class="flex items-baseline justify-between border-b border-foreground pb-3">
      <h2 class="text-sm font-semibold">Selected work</h2>
      <span class="font-mono text-xs text-muted-foreground">{{ projects.length }} projects</span>
    </div>

    <ol>
      <li
        v-for="(project, i) in projects"
        :id="project.slug"
        :key="project.slug"
        class="grid gap-6 border-b py-10 md:grid-cols-[15rem_1fr] md:gap-10"
      >
        <div class="flex flex-col">
          <span class="font-mono text-xs text-muted-foreground">{{ String(i + 1).padStart(2, '0') }}</span>
          <div class="mt-2 flex items-center gap-3">
            <span
              v-if="project.logo"
              class="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg"
              :class="project.logo.padded && 'bg-white p-1 ring-1 ring-border'"
            >
              <img :src="project.logo.src" alt="" width="32" height="32" class="size-full object-contain">
            </span>
            <span
              v-else
              aria-hidden="true"
              class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-semibold"
            >
              {{ project.name.charAt(0) }}
            </span>
            <h3 class="text-2xl font-semibold tracking-tight">{{ project.name }}</h3>
          </div>
          <p class="mt-1 text-sm text-muted-foreground">{{ project.kind }}</p>

          <div class="mt-4 flex flex-col gap-1 text-sm md:mt-auto md:pt-6">
            <a
              v-if="project.link"
              :href="project.link.href"
              target="_blank"
              rel="noopener noreferrer"
              class="link-underline w-fit font-medium text-accent"
            >
              {{ project.link.label }} ↗
            </a>
            <span v-if="project.status" class="text-xs text-muted-foreground">{{ project.status }}</span>
          </div>
        </div>

        <div>
          <p class="max-w-2xl text-lg leading-snug text-pretty">{{ project.summary }}</p>

          <ul class="mt-5 max-w-2xl space-y-2.5">
            <li
              v-for="detail in project.details"
              :key="detail"
              class="grid grid-cols-[0.875rem_1fr] text-[15px] leading-relaxed text-muted-foreground"
            >
              <span aria-hidden="true" class="text-border">–</span>
              <span>{{ detail }}</span>
            </li>
          </ul>

          <p class="mt-6 font-mono text-xs leading-relaxed text-muted-foreground">
            {{ project.stack.join(' / ') }}
          </p>
        </div>
      </li>
    </ol>

    <div class="mt-16 grid gap-6 md:grid-cols-[15rem_1fr] md:gap-10">
      <div>
        <h3 class="text-sm font-semibold">At PT Railink</h3>
        <p class="mt-1 text-sm text-muted-foreground">Internal, not public</p>
      </div>
      <dl class="grid gap-x-8 gap-y-5 sm:grid-cols-3">
        <div v-for="item in workProjects" :key="item.name">
          <dt class="text-[15px] font-medium">{{ item.name }}</dt>
          <dd class="mt-1 text-sm leading-relaxed text-muted-foreground">{{ item.desc }}</dd>
        </div>
      </dl>
    </div>
  </section>
</template>
