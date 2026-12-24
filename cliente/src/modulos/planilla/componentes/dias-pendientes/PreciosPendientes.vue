<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { PrecioPendiente } from '../../servicios/dias-de-cuadrilla.tipos';

/** El trabajo ya anotado que espera precio; al ponerlo se completa solo. */
defineProps<{ precios: { precio: PrecioPendiente; texto: string }[] }>();
defineEmits<{ poner: [precio: PrecioPendiente] }>();
</script>

<template>
  <section
    v-if="precios.length"
    class="space-y-2 rounded-2xl bg-trigo-300/30 p-4 dark:bg-trigo-500/10"
    aria-label="Precios pendientes"
  >
    <h2 class="font-semibold">Precios pendientes</h2>
    <ul class="space-y-2">
      <li
        v-for="{ precio, texto } in precios"
        :key="`${precio.formaDeLaborId}-${precio.localidadId}`"
        class="flex flex-wrap items-center justify-between gap-2 text-sm"
      >
        <span class="min-w-0 flex-1">{{ texto }}</span>
        <BotonBase
          v-permiso="'planilla.precios-de-labor.crear'"
          variante="secundario"
          pequeno
          @click="$emit('poner', precio)"
        >
          Poner precio
        </BotonBase>
      </li>
    </ul>
  </section>
</template>
