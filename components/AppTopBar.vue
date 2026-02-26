<template>
  <header class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
    <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
      <NuxtLink to="/dashboard" class="text-sm font-semibold tracking-wide text-slate-800">
        CV IA
      </NuxtLink>

      <nav class="flex items-center gap-2 sm:gap-3">
        <NuxtLink
          to="/dashboard"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Dashboard
        </NuxtLink>
        <NuxtLink
          to="/profile"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Profile
        </NuxtLink>
        <NuxtLink
          to="/generate"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Generate
        </NuxtLink>
        <NuxtLink
          to="/login"
          class="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100"
        >
          Log out
        </NuxtLink>
      </nav>
    </div>
  </header>
</template>
