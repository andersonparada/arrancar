<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import type { ImpuestoRetenido, TratoDeLaRetencion } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import OpcionesDeRadio from './OpcionesDeRadio.vue';

/** Cuando la factura tiene retenciones: cuánto se entregó de verdad y, si no se retuvo, quién lo paga. */
const props = defineProps<{
  /** Lo que falta por pagar, ya sin lo retenido. */
  neto: number;
  retenciones: { impuesto: ImpuestoRetenido; monto: number }[];
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDePago>({ required: true });

const nombres: Record<ImpuestoRetenido, string> = { iva: 'La retención del IVA', isr: 'La retención del ISR' };
const marcadas = computed(() =>
  props.retenciones.filter((r) => props.retenciones.length === 1 || edicion.value.sinRetener.includes(r.impuesto)),
);
const noRetenido = computed(() => marcadas.value.reduce((suma, r) => suma + r.monto, 0));
const todo = computed(() => props.neto + props.retenciones.reduce((suma, r) => suma + r.monto, 0));
const entregado = computed({
  get: () => (edicion.value.noRetuve ? 'no' : 'si'),
  set: (valor) => (edicion.value.noRetuve = valor === 'no'),
});
const cuanto = computed(() => [
  { valor: 'si', texto: textos.yaLeRetuve(formatearMonto(props.neto)) },
  { valor: 'no', texto: textos.noLeRetuve(formatearMonto(todo.value)), ayuda: textos.noLeRetuveAyuda },
]);
const tratos: { valor: TratoDeLaRetencion; texto: string }[] = [
  { valor: 'absorbida', texto: textos.laEmpresa },
  { valor: 'por_cobrar', texto: textos.seLosCobro },
];
</script>

<template>
  <div class="space-y-4">
    <OpcionesDeRadio v-model="entregado" :etiqueta="textos.cuanto" :opciones="cuanto" :error="errores.sinRetener" />
    <template v-if="edicion.noRetuve">
      <fieldset v-if="retenciones.length > 1">
        <legend class="mb-1.5 text-sm font-medium">{{ textos.cualNoRetuvo }}</legend>
        <label
          v-for="r in retenciones"
          :key="r.impuesto"
          class="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
        >
          <input v-model="edicion.sinRetener" type="checkbox" :value="r.impuesto" class="size-5 accent-campo-600" />
          {{ nombres[r.impuesto] }} ({{ formatearMonto(r.monto) }})
        </label>
      </fieldset>
      <OpcionesDeRadio
        v-if="noRetenido > 0"
        v-model="edicion.tratoDeLaRetencion"
        columnas
        :etiqueta="textos.quienPaga(formatearMonto(noRetenido))"
        :opciones="tratos"
        :error="errores.tratoDeLaRetencion"
      />
    </template>
  </div>
</template>
