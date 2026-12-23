<script setup lang="ts">
import { computed } from 'vue';
import { Wheat } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { AvisoVisible } from '../../composables/labores/usar-avisos-ocultos';

/** Lo que el servidor avisa del costo (nunca bloquea). El de un lote con su propio contrato se puede ocultar. */
const props = defineProps<{ avisos: AvisoVisible[]; ocultos: number }>();
const emit = defineEmits<{ ocultar: [marca: string]; mostrar: [] }>();
const hayAvisoDeRenta = computed(() => props.avisos.some((a) => a.codigo === 'renta_en_especie_sin_devengar'));
</script>

<template>
  <div v-if="avisos.length || ocultos" class="mb-4 space-y-2" role="region" aria-label="Avisos del costo">
    <div
      v-for="aviso in avisos"
      :key="aviso.mensaje"
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="note"
    >
      <p class="min-w-0 flex-1 basis-48">{{ aviso.mensaje }}</p>
      <BotonBase
        v-if="aviso.marca"
        variante="secundario"
        pequeno
        :aria-label="`Ocultar el aviso: ${aviso.mensaje}`"
        @click="emit('ocultar', aviso.marca)"
      >
        Ocultar
      </BotonBase>
    </div>
    <span v-if="hayAvisoDeRenta" v-permiso="'cultivos.asignaciones.crear'" class="inline-block">
      <RouterLink :to="{ name: 'cultivos.renta-en-especie' }" class="contents">
        <BotonBase variante="secundario" pequeno :icono="Wheat">Anotar la renta que se paga con cosecha</BotonBase>
      </RouterLink>
    </span>
    <BotonBase v-if="ocultos" variante="fantasma" pequeno @click="emit('mostrar')">
      {{ ocultos === 1 ? 'Ver 1 aviso oculto' : `Ver ${ocultos} avisos ocultos` }}
    </BotonBase>
  </div>
</template>
