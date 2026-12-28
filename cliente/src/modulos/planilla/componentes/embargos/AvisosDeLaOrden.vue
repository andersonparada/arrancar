<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import {
  avisoDeReduccion,
  RETENIDO_POR_OTRA_ORDEN,
  TEXTOS_DE_TERMINACION,
} from '../../composables/embargos/avisos-de-la-orden';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import SolicitudesPendientes from './SolicitudesPendientes.vue';

/** Lo que hay que saber de la orden antes de leer sus resoluciones: qué falta, qué espera y qué frena la devolución. */
const props = defineProps<{ resumen: ResumenDeResoluciones; descuento: Descuento; puedeTerminar: boolean }>();
const emit = defineEmits<{ terminar: [] }>();
const terminacion = computed(() =>
  props.resumen.terminacion ? TEXTOS_DE_TERMINACION[props.resumen.terminacion] : null,
);
const reduccion = computed(() => avisoDeReduccion(props.resumen, props.descuento));
const retenido = computed(
  () => props.resumen.retenidoPorOtraOrden && props.resumen.resoluciones.some((r) => r.sirveParaDevolver),
);
</script>

<template>
  <div v-if="terminacion" class="space-y-2 rounded-xl bg-amber-100 p-3 text-sm dark:bg-amber-900/40" role="alert">
    <p class="text-amber-900 dark:text-amber-100">{{ terminacion.aviso }}</p>
    <BotonBase v-if="puedeTerminar" pequeno @click="emit('terminar')">{{ terminacion.boton }}</BotonBase>
  </div>
  <p v-if="reduccion" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ reduccion }}
  </p>
  <SolicitudesPendientes
    :pendientes="resumen.pendientes"
    :clase="descuento.clase"
    :fecha-de-inicio="descuento.fechaDeInicio"
  />
  <p v-if="retenido" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ RETENIDO_POR_OTRA_ORDEN }}
  </p>
</template>
