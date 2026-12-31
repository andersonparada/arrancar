<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { mesesDeCaptura, montoDeCadaMes, type Captura } from '../../composables/presupuestos/captura';
import { opcionesDeMeses } from '../../composables/presupuestos/meses';
import { deCentavos, aCentavos } from '../../composables/presupuestos/montos';
import OpcionesDeFrecuencia from './OpcionesDeFrecuencia.vue';

const props = defineProps<{ meses: string[]; errores: Record<string, string> }>();
const captura = defineModel<Captura>({ required: true });
const opciones = computed(() => opcionesDeMeses(props.meses));

/** Lo que se va a anotar, dicho antes de guardar. */
const resumen = computed(() => {
  const monto = montoDeCadaMes(captura.value);
  const cuantos = mesesDeCaptura(captura.value, props.meses).length;
  if (monto === null || cuantos === 0) return '';
  if (cuantos === 1) return `Se anotará ${formatearMonto(monto)} en un mes.`;
  const total = formatearMonto(deCentavos(aCentavos(monto) * cuantos));
  return `Se anotarán ${formatearMonto(monto)} en cada uno de ${cuantos} meses: ${total} en total.`;
});
</script>

<template>
  <div class="space-y-4">
    <OpcionesDeFrecuencia v-model="captura.frecuencia" />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="captura.desde"
        :etiqueta="captura.frecuencia === 'una_vez' ? 'En qué mes' : 'Desde'"
        :opciones="opciones"
      />
      <CampoSelector
        v-if="captura.frecuencia === 'cada_mes'"
        v-model="captura.hasta"
        etiqueta="Hasta"
        :opciones="opciones"
        :error="errores.hasta"
      />
    </div>
    <div v-if="captura.porUnidad" class="grid grid-cols-2 gap-4">
      <CampoTexto v-model="captura.cantidad" etiqueta="Cantidad" modo-de-entrada="decimal" :error="errores.cantidad" />
      <CampoTexto
        v-model="captura.costoUnitario"
        etiqueta="Precio de cada uno"
        modo-de-entrada="decimal"
        :error="errores.costoUnitario"
      />
    </div>
    <CampoTexto
      v-else
      v-model="captura.monto"
      :etiqueta="captura.frecuencia === 'cada_mes' ? 'Cuánto cada mes (Q)' : 'Cuánto (Q)'"
      modo-de-entrada="decimal"
      requerido
      :error="errores.monto"
      ayuda="Sin el IVA que su empresa pueda acreditar; si no acredita IVA, escriba el total."
    />
    <label class="flex items-center gap-2 text-sm">
      <input v-model="captura.porUnidad" type="checkbox" class="rounded border-tierra-300 text-campo-600" />
      Prefiero escribir cantidad y precio
    </label>
    <p role="status" class="text-sm font-medium text-campo-800 dark:text-campo-300">{{ resumen }}</p>
  </div>
</template>
