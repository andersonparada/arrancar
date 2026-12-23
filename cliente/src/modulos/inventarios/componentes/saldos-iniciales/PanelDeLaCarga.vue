<script setup lang="ts">
import { computed } from 'vue';
import { Info } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { ETIQUETAS_DE_METODO } from '../../composables/compartido/etiquetas';
import {
  ayudasDeLaCarga,
  resumenDeLaCarga,
  type EstadoDeLaCarga,
} from '../../composables/saldos-iniciales/textos-de-saldos';
import type { PantallaDeSaldos } from '../../servicios/saldos-iniciales.api';

/** El estado de la carga inicial: el día del saldo, el método, lo cargado y qué falta para poder cargar. */
const props = defineProps<{ pantalla: PantallaDeSaldos; estado: EstadoDeLaCarga; puedeVerCostos: boolean }>();

const sesion = usarSesion();
const ayudas = computed(() => (props.estado === 'abierta' ? ayudasDeLaCarga(sesion.moduloActivo) : []));

const EXPLICACIONES: Record<EstadoDeLaCarga, string | null> = {
  sin_fecha:
    'La empresa todavía no tiene fecha de inicio. Defínala en la carga inicial de la empresa: los saldos se cargan al día anterior.',
  cerrada: 'La carga inicial ya se cerró: los saldos no se pueden agregar, corregir ni eliminar.',
  sin_metodo: 'Antes del primer saldo hay que elegir cómo se calcula el costo (método de costeo).',
  abierta: null,
};

const aviso = computed(() => {
  if (props.estado === 'abierta' && !props.puedeVerCostos) {
    return 'No tiene permiso para ver costos: puede ver cantidades y quitar renglones, pero no agregar ni corregir, porque cada renglón lleva su costo.';
  }
  return EXPLICACIONES[props.estado];
});
</script>

<template>
  <TarjetaBase class="space-y-3">
    <dl class="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
      <div v-if="pantalla.fechaDelSaldo">
        <dt class="text-xs text-tierra-500">Saldo al</dt>
        <dd class="font-semibold">{{ formatearFecha(pantalla.fechaDelSaldo) }}</dd>
      </div>
      <div v-if="pantalla.metodo.elegido">
        <dt class="text-xs text-tierra-500">Método de costeo</dt>
        <dd class="font-semibold">{{ ETIQUETAS_DE_METODO[pantalla.metodo.metodo] }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Cargado</dt>
        <dd class="font-semibold" aria-live="polite">{{ resumenDeLaCarga(pantalla) }}</dd>
      </div>
    </dl>
    <ul v-if="ayudas.length" role="note" class="space-y-1 text-sm text-tierra-600 dark:text-tierra-300">
      <li v-for="ayuda in ayudas" :key="ayuda">{{ ayuda }}</li>
    </ul>
    <p
      v-if="aviso"
      role="status"
      class="flex items-start gap-2 rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-700/50"
    >
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{{ aviso }}</span>
    </p>
  </TarjetaBase>
</template>
