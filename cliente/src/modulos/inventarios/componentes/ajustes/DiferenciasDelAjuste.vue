<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { admiteSoportes } from '../../composables/ajustes/detalles-de-ajuste';
import { admiteCompletarSoporte } from '../../composables/ajustes/soporte-posterior';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import LineaDelAjuste from './LineaDelAjuste.vue';

/** Las diferencias por artículo de la ficha, con lo que se puede hacer con el soporte de cada una. */
defineProps<{ ajuste: Ajuste; lineaOcupada: string | null }>();
const emit = defineEmits<{
  subir: [linea: LineaDeAjuste, archivo: File | undefined];
  abrir: [linea: LineaDeAjuste];
  completar: [linea: LineaDeAjuste];
}>();
</script>

<template>
  <TarjetaBase>
    <h2 class="font-semibold">Diferencias por artículo</h2>
    <ul class="mt-2 divide-y divide-tierra-100 dark:divide-tierra-800">
      <li v-for="linea in ajuste.lineas" :key="linea.id">
        <LineaDelAjuste
          :linea="linea"
          :admite-soporte="admiteSoportes(ajuste)"
          :completable="admiteCompletarSoporte(ajuste, linea)"
          :pide-factura="linea.requiereFactura && ajuste.estado !== 'anulado'"
          :ocupada="lineaOcupada === linea.id"
          @subir="(archivo) => emit('subir', linea, archivo)"
          @abrir="emit('abrir', linea)"
          @completar="emit('completar', linea)"
        />
      </li>
    </ul>
  </TarjetaBase>
</template>
