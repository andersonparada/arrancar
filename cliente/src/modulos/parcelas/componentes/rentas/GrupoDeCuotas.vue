<script setup lang="ts">
import { useId } from 'vue';
import type { GrupoDeCuotas } from '../../composables/rentas/edicion-de-rentas';
import type { CuotaDeLaLista } from '../../servicios/rentas.api';
import TarjetaDeCuota from './TarjetaDeCuota.vue';

/** Las cuotas de un mes bajo su título, en una cuadrícula que en el celular es de una columna. */
defineProps<{ grupo: GrupoDeCuotas; hoy: string; sinContrato?: boolean }>();
const emit = defineEmits<{
  marcar: [cuota: CuotaDeLaLista];
  omitir: [cuota: CuotaDeLaLista];
  desmarcar: [cuota: CuotaDeLaLista];
}>();
const idDelTitulo = useId();
</script>

<template>
  <section :aria-labelledby="idDelTitulo">
    <h2
      :id="idDelTitulo"
      class="mb-3 text-sm font-semibold tracking-wide text-tierra-600 uppercase dark:text-tierra-300"
    >
      {{ grupo.titulo }}
      <span class="font-normal normal-case">({{ grupo.cuotas.length }})</span>
    </h2>
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <TarjetaDeCuota
        v-for="cuota in grupo.cuotas"
        :key="cuota.id"
        :cuota="cuota"
        :hoy="hoy"
        :sin-contrato="sinContrato"
        @marcar="emit('marcar', cuota)"
        @omitir="emit('omitir', cuota)"
        @desmarcar="emit('desmarcar', cuota)"
      />
    </div>
  </section>
</template>
