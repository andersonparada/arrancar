<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { enlacesDelReparto } from '../../composables/jornadas/enlaces-del-reparto';
import { textoDeLoQueFaltaDelPlazo } from '../../composables/cuadrillas/detalles-de-cuadrilla';
import type { DatosParaLasAltas } from '../../servicios/jornadas.api';

/**
 * Antes de llenar los datos de alguien nuevo: lo que le falta a la cuadrilla y las jornadas anteriores sin repartir.
 * El botón de alta (el `slot`) se ofrece cuando ya se puede seguir.
 */
/** Lo que aquí se mira; «El día de la cuadrilla» trae esto mismo con su cuadrilla. */
type DatosDelAviso = Pick<
  DatosParaLasAltas,
  | 'cuadrillaId'
  | 'faltaParaElPlazo'
  | 'jornadasAnteriores'
  | 'jornadasAnterioresFueraDeAlcance'
  | 'altasConJornadasAnteriores'
>;
const props = defineProps<{ datos: DatosDelAviso | null }>();
const emit = defineEmits<{ recargar: [] }>();
const sesion = usarSesion();
const { editarCuadrilla } = enlacesDelReparto(sesion.puede);
const continuar = ref(false);

const anteriores = computed(() => props.datos?.jornadasAnteriores ?? []);
const ocultas = computed(() => props.datos?.jornadasAnterioresFueraDeAlcance ?? 0);
const hayAnteriores = computed(() => anteriores.value.length + ocultas.value > 0);
const bloquea = computed(() => hayAnteriores.value && props.datos?.altasConJornadasAnteriores === 'bloquear');
const sePuede = computed(() => !hayAnteriores.value || (continuar.value && !bloquea.value));
const caja = 'space-y-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10';
</script>

<template>
  <div class="space-y-2">
    <div v-if="datos?.faltaParaElPlazo.length" :class="caja" role="alert">
      <p>{{ textoDeLoQueFaltaDelPlazo(datos.faltaParaElPlazo) }}</p>
      <p class="flex flex-wrap items-center gap-2">
        <RouterLink
          v-if="editarCuadrilla"
          :to="{ name: 'planilla.cuadrillas.editar', params: { cuadrillaId: datos.cuadrillaId } }"
          class="underline"
          target="_blank"
          >Completar la cuadrilla (en otra pestaña)</RouterLink
        >
        <span v-else>Pida que la complete quien administra las cuadrillas.</span>
        <BotonBase variante="secundario" pequeno @click="emit('recargar')">Ya la completé</BotonBase>
      </p>
    </div>
    <div v-if="hayAnteriores && !sePuede" :class="caja">
      <p class="font-medium">Hay jornadas anteriores de esta cuadrilla sin repartir.</p>
      <ul>
        <li v-for="jornada in anteriores" :key="jornada.jornadaId">
          {{ formatearFecha(jornada.fecha) }}: {{ jornada.personas }} persona(s)
        </li>
        <li v-if="ocultas">{{ ocultas }} de localidades que usted no ve.</li>
      </ul>
      <p v-if="bloquea">Repártalas antes de dar de alta a alguien.</p>
      <p class="flex flex-wrap items-center gap-2">
        <RouterLink
          v-if="anteriores.length"
          :to="{ name: 'planilla.jornadas.repartir', params: { jornadaId: anteriores[0]!.jornadaId } }"
          class="inline-flex min-h-11 items-center rounded-lg bg-campo-700 px-4 font-medium text-white"
          >Repartir primero la más antigua</RouterLink
        >
        <BotonBase v-if="!bloquea" variante="secundario" @click="continuar = true">Continuar</BotonBase>
      </p>
    </div>
    <slot v-if="sePuede" />
  </div>
</template>
