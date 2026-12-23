<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  muestraConcepto,
  type EdicionDeSalida,
  type PedidoDeSalida,
} from '../../composables/salidas/edicion-de-salida';
import {
  AYUDA_DE_SALDOS_INICIALES,
  AYUDA_LARGA_DE_SALDOS_INICIALES,
  OPCIONES_DE_CAUSA,
} from '../../composables/salidas/textos-de-salidas';
import CampoDeConceptoDeGasto from './CampoDeConceptoDeGasto.vue';

/** La causa (en una compra anterior al inicio) y el concepto de gasto, según lo que pida el servidor. */
defineProps<{ pedido: PedidoDeSalida; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeSalida>({ required: true });
const sesion = usarSesion();
const conContabilidad = computed(() => sesion.moduloActivo('contabilidad'));
</script>

<template>
  <template v-if="pedido.pideCausa">
    <CampoSelector
      v-model="edicion.causa"
      etiqueta="Por qué se descarta"
      :opciones="opcionesDeLista(OPCIONES_DE_CAUSA, false)"
      requerido
      :error="errores.causa"
      texto-vacio="Elija la causa"
    />
    <div v-if="conContabilidad" class="space-y-2 text-sm text-tierra-700 dark:text-tierra-300">
      <p>{{ AYUDA_DE_SALDOS_INICIALES }}</p>
      <details>
        <summary class="cursor-pointer font-medium text-campo-800 dark:text-campo-300">Ver un ejemplo</summary>
        <p v-for="parrafo in AYUDA_LARGA_DE_SALDOS_INICIALES" :key="parrafo" class="mt-1">{{ parrafo }}</p>
      </details>
    </div>
  </template>
  <CampoDeConceptoDeGasto
    v-if="muestraConcepto(pedido, edicion)"
    v-model="edicion.conceptoDeGastoId"
    :conceptos="pedido.conceptos"
    requerido
    :error="errores.conceptoDeGastoId"
  />
</template>
