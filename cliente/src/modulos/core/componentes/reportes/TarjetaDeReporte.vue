<script setup lang="ts">
import type { Component } from 'vue';
import { ChevronRight } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/** Un reporte en la lista: toda la tarjeta lleva a él (se alcanza con Tab y se abre con Enter). */
defineProps<{ titulo: string; descripcion: string; destino: string; icono: Component }>();
</script>

<template>
  <RouterLink
    :to="destino"
    class="block h-full rounded-2xl transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
  >
    <TarjetaBase class="flex h-full items-start gap-3">
      <component :is="icono" class="mt-0.5 size-5 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <p class="font-semibold">{{ titulo }}</p>
        <p class="mt-0.5 text-sm text-tierra-600 dark:text-tierra-300">{{ descripcion }}</p>
      </div>
      <ChevronRight class="mt-0.5 size-4 shrink-0 text-tierra-400" aria-hidden="true" />
    </TarjetaBase>
  </RouterLink>
</template>
