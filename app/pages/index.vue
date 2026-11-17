<script setup lang="ts">
useHead({
  htmlAttrs: { lang: 'en' },
})
</script>

<template>
  <div class="min-h-screen bg-background">
    <SectionsNavbar />
    <main>
      <SectionsHero />
      <SectionsProjects />
      <SectionsExperience />
      <SectionsEducation />
      <SectionsAbout />
    </main>
    <SectionsFooter />
  </div>
</template>
