<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const scrolled = ref(false)

const links = [
  { label: 'Work', href: '#work' },
  { label: 'Experience', href: '#experience' },
  { label: 'Education', href: '#education' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
]

function onScroll() {
  scrolled.value = window.scrollY > 8
}

onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <header
    class="sticky top-0 z-50 bg-background/90 backdrop-blur-sm transition-[border-color] duration-200 border-b"
    :class="scrolled ? 'border-border' : 'border-transparent'"
  >
    <div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
      <a href="#top" class="text-sm font-semibold tracking-tight">Arie Arifin</a>

      <nav aria-label="Sections">
        <ul class="flex items-center gap-4 sm:gap-7">
          <li v-for="link in links" :key="link.href" :class="link.href === '#contact' && 'max-sm:hidden'">
            <a
              :href="link.href"
              class="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {{ link.label }}
            </a>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>
