<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDelTotal, type TotalesDelCarrito } from '../../composables/edicion-de-venta';
import { cuadreDeLaFactura } from '../../composables/venta-con-factura/edicion-de-factura';

/** Lo que suman los renglones contra el total impreso, qué falta y el botón de registrar. */
const props = defineProps<{
  totalImpreso: string;
  totales: TotalesDelCarrito;
  problema: string | null;
  rechazo: string | null;
  enviando: boolean;
  /** Ya se escribió algún renglón: antes no hay nada que sumar ni que revisar. */
  empezada: boolean;
}>();
const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const cuadre = computed(() => cuadreDeLaFactura(props.totalImpreso, props.totales));
const frase = computed(() => {
  const { cuadra, diferencia } = cuadre.value;
  if (cuadra) return 'Cuadra con la factura.';
  if (diferencia === null) return 'Escriba el total de la factura para compararlo.';
  return diferencia > 0
    ? `Faltan ${enMonto(diferencia)} para el total de la factura.`
    : `Sobran ${enMonto(-diferencia)} sobre el total de la factura.`;
});
</script>

<template>
  <div class="space-y-3">
    <p class="flex flex-wrap items-baseline justify-between gap-2">
      <span class="text-sm">Suman los renglones</span>
      <strong class="text-xl tabular-nums">{{ empezada ? textoDelTotal(totales, enMonto) : '—' }}</strong>
    </p>
    <p
      role="status"
      class="text-sm font-medium"
      :class="cuadre.cuadra ? 'text-campo-800 dark:text-campo-300' : 'text-amber-800 dark:text-amber-300'"
    >
      {{ frase }}
    </p>
    <p v-if="rechazo" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">{{ rechazo }}</p>
    <p v-if="problema" id="falta-en-la-factura" class="text-sm text-tierra-700 dark:text-tierra-200">{{ problema }}</p>
    <BotonBase
      tipo="submit"
      class="w-full sm:w-auto"
      :cargando="enviando"
      :deshabilitado="!!problema"
      :aria-describedby="problema ? 'falta-en-la-factura' : undefined"
    >
      Registrar la venta
    </BotonBase>
  </div>
</template>
