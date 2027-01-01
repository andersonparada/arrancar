<script setup lang="ts">
import { computed, useId } from 'vue';
import CampoTexto from '../CampoTexto.vue';
import {
  mesDeLaFacturaPideMotivo,
  nombreDelMes,
  type EleccionDeMes,
  type MesDeLasVentas,
} from '../../utilidades/ventas-anotadas';

/** En qué mes quedan el IVA y el ISR de lo ya anotado, cuando la factura es de un mes posterior a la entrega. */
const props = defineProps<{ meses: MesDeLasVentas; hayQueElegir: boolean; deOtraCaja?: boolean }>();
const mes = defineModel<EleccionDeMes>('mes', { required: true });
const motivo = defineModel<string>('motivo', { required: true });
const grupo = useId();

const opciones = computed(() => {
  if (props.meses?.clase !== 'elegir') return [];
  const deLaEntrega = nombreDelMes(props.meses.entrega);
  const deLaFactura = {
    valor: 'factura' as const,
    texto: `El mes de la factura: ${nombreDelMes(props.meses.factura)}`,
  };
  const deAntes = props.hayQueElegir
    ? { valor: 'entrega' as const, texto: `El mes de la entrega: ${deLaEntrega}` }
    : { valor: 'corresponde' as const, texto: `El mes de la entrega: ${deLaEntrega} (lo normal con mercadería)` };
  return [deAntes, deLaFactura];
});
const pideMotivo = computed(() =>
  mesDeLaFacturaPideMotivo({ mes: mes.value, hayQueElegir: props.hayQueElegir, deOtraCaja: props.deOtraCaja }),
);
</script>

<template>
  <p v-if="meses?.clase === 'varios'" class="text-sm text-tierra-600 dark:text-tierra-300">
    Las ventas son de varios meses: la factura queda en el mes de su fecha. Cada entrega debe su IVA en su mes; avise a
    su contador.
  </p>
  <fieldset v-else-if="meses" class="space-y-2">
    <legend class="text-sm font-semibold">¿En qué mes quedan el IVA y el ISR?</legend>
    <p v-if="hayQueElegir && !deOtraCaja" class="text-sm text-tierra-600 dark:text-tierra-300">
      Si ya cobró completo el servicio, es el mes del cobro.
    </p>
    <label v-for="opcion in opciones" :key="opcion.valor" class="flex min-h-11 items-center gap-3 text-sm">
      <input v-model="mes" type="radio" :name="grupo" :value="opcion.valor" class="size-4 accent-campo-600" />
      {{ opcion.texto }}
    </label>
    <template v-if="pideMotivo">
      <p v-if="!deOtraCaja" class="text-sm text-trigo-800 dark:text-trigo-300">
        El IVA de la mercadería se debe en el mes de la entrega. Si ya lo declaró allí, no lo pague otra vez.
      </p>
      <CampoTexto
        v-model="motivo"
        etiqueta="¿Por qué queda en el mes de la factura?"
        :longitud-maxima="200"
        requerido
      />
    </template>
  </fieldset>
</template>
