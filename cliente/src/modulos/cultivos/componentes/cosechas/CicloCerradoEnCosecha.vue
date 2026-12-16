<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { guiaTrasCierreActiva } from '../../composables/cosechas/guia-tras-cierre';
import GuiaDeSubproductoTrasCierre from './GuiaDeSubproductoTrasCierre.vue';

/**
 * Bajo el selector de ciclo: «¿Busca un ciclo ya cerrado?» abre la guía del subproducto tras el cierre, donde el
 * pesador la busca. Si el servidor rechazó el subproducto por ciclo cerrado (`forzar`), la guía se abre sola.
 */
const props = defineProps<{ forzar: boolean }>();
const sesion = usarSesion();
const abierta = ref(false);
const id = useId();
const aplica = computed(() =>
  guiaTrasCierreActiva(sesion.config('cultivos.cosechas.subproducto_tras_cierre', 'rechazar')),
);
const visible = computed(() => abierta.value || props.forzar);
</script>

<template>
  <div v-if="aplica" class="-mt-2 space-y-2">
    <button
      type="button"
      class="rounded text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
      :aria-expanded="visible"
      :aria-controls="id"
      @click="abierta = !abierta"
    >
      ¿Busca un ciclo ya cerrado?
    </button>
    <div v-if="visible" :id="id">
      <GuiaDeSubproductoTrasCierre :alerta="forzar" />
    </div>
  </div>
</template>
