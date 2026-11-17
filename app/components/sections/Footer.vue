<template>
  <footer id="contact" class="mt-8 bg-foreground text-background">
    <div class="mx-auto max-w-5xl px-6 py-20 sm:py-28">
      <p class="font-mono text-xs text-background/60">Contact</p>
      <h2 class="mt-5 max-w-3xl text-balance text-3xl leading-tight font-semibold tracking-[-0.03em] sm:text-5xl">
        Hiring, or have something that needs building? Email is fastest.
      </h2>

      <a
        href="mailto:ariearfn@gmail.com"
        class="link-underline mt-8 inline-block text-xl font-medium text-[#f08a63] sm:text-2xl"
      >
        ariearfn@gmail.com
      </a>

      <div class="mt-16 flex flex-col justify-between gap-4 border-t border-background/15 pt-6 text-sm text-background/60 sm:flex-row">
        <div class="flex gap-6">
          <a href="https://www.linkedin.com/in/ariearifin/" target="_blank" rel="noopener noreferrer" class="hover:text-background">LinkedIn</a>
          <a href="https://github.com/ariearfn" target="_blank" rel="noopener noreferrer" class="hover:text-background">GitHub</a>
        </div>
        <p>© {{ new Date().getFullYear() }} Arie Arifin · Jakarta</p>
      </div>
    </div>
  </footer>
</template>
