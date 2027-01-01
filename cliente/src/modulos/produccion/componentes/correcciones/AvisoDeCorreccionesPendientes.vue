<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { Scale } from 'lucide-vue-next';

/** En la lista de lotes: cuántas correcciones esperan que alguien las apruebe. */
defineProps<{ cuantas: number }>();
</script>

<template>
  <p
    v-if="cuantas"
    class="mb-4 flex items-center gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/15"
    role="status"
  >
    <Scale class="size-4 shrink-0" aria-hidden="true" />
    <span class="min-w-0">
      {{ cuantas === 1 ? 'Hay 1 corrección de peso por aprobar.' : `Hay ${cuantas} correcciones de peso por aprobar.` }}
      <RouterLink :to="{ name: 'produccion.correcciones' }" class="font-medium underline">Verlas</RouterLink>
    </span>
  </p>
</template>
