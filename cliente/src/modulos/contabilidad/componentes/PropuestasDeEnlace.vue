<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { PropuestaDeEnlace } from '../servicios/enlaces.api';

/** Lo que se le propone enlazar a una empresa ya configurada: nada cambia hasta que lo acepte. */
defineProps<{ propuestas: PropuestaDeEnlace[]; enviando: boolean }>();
const emit = defineEmits<{ aceptar: [propuesta: PropuestaDeEnlace] }>();
</script>

<template>
  <section
    v-if="propuestas.length > 0"
    class="mb-4 rounded-lg bg-trigo-300/30 p-3 dark:bg-trigo-500/10"
    aria-label="Enlaces propuestos"
  >
    <h2 class="font-semibold">Enlaces propuestos</h2>
    <ul class="mt-2 space-y-2">
      <li v-for="propuesta in propuestas" :key="propuesta.llave" class="flex flex-wrap items-center gap-2">
        <span class="min-w-0 flex-1 basis-56 text-sm break-words">
          «{{ propuesta.llaveNombre }}» en {{ propuesta.cuentaCodigo }} {{ propuesta.cuentaNombre }}
        </span>
        <BotonBase :disabled="enviando" @click="emit('aceptar', propuesta)">
          Enlazar<span class="sr-only"> {{ propuesta.llaveNombre }}</span>
        </BotonBase>
      </li>
    </ul>
  </section>
</template>
