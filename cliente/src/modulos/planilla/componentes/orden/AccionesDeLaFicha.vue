<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { AccionesDeLaFicha } from '../../composables/orden/acciones-de-la-ficha';
import type { ParteDeLaOrden } from '../../composables/embargos/correccion-de-la-orden';

/** Lo que hoy se puede hacer con la orden; lo que no se puede dice por qué. */
defineProps<{ acciones: AccionesDeLaFicha }>();
const emit = defineEmits<{
  corregir: [parte: ParteDeLaOrden];
  resolucion: [];
  levantamiento: [];
  informe: [];
  confirmarAnulacion: [];
}>();

const TEXTOS: Record<ParteDeLaOrden, string> = {
  oficio: 'Completar datos',
  recepcion: 'Corregir la fecha de recepción',
  entrega: 'Cambiar a quién se entrega',
  lo_que_pide: 'Corregir lo que se retiene',
  clase: 'Corregir la clase',
};
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap gap-2">
      <BotonBase
        v-for="parte in acciones.correcciones"
        :key="parte.valor"
        variante="secundario"
        :deshabilitado="parte.bloqueo !== null"
        @click="emit('corregir', parte.valor)"
      >
        {{ parte.boton ?? TEXTOS[parte.valor] }}
      </BotonBase>
      <template v-if="acciones.registrarResolucion">
        <BotonBase variante="secundario" @click="emit('resolucion')">Registrar resolución</BotonBase>
        <BotonBase variante="secundario" @click="emit('levantamiento')">El juzgado levantó la orden</BotonBase>
      </template>
      <BotonBase v-if="acciones.anotarInforme" @click="emit('informe')">Anotar informe al juzgado</BotonBase>
      <BotonBase v-if="acciones.confirmarAnulacion" variante="secundario" @click="emit('confirmarAnulacion')">
        Confirmar la anulación por error
      </BotonBase>
    </div>
    <p
      v-for="parte in acciones.correcciones.filter((p) => p.bloqueo)"
      :key="parte.valor"
      class="text-xs text-tierra-600 dark:text-tierra-300"
    >
      {{ parte.boton ?? TEXTOS[parte.valor] }}: {{ parte.bloqueo }}
    </p>
  </div>
</template>
