<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { yaUsadoCentavos } from '../../composables/depositos/cuentas-del-deposito';
import { ayudaDelDineroSinRecibo, montoDeDepositarTodo } from '../../composables/depositos/dinero-sin-recibo';
import type { EdicionDeDeposito } from '../../composables/depositos/edicion-de-deposito';

/** Lo que se deposita sin recibo y, si pasa de lo que hay, por qué. */
const props = defineProps<{
  errores: Record<string, string>;
  /** Hasta cuánto se deposita hoy sin dar explicaciones; `null` si no se pudo saber. */
  topeCentavos: number | null;
  sobreElTopeCentavos: number;
  excesoCentavos: number;
  /** Quedan recibos en efectivo sin marcar: el dinero que falta puede estar ahí. */
  hayRecibosSinMarcar: boolean;
  alCorregir?: boolean;
}>();
const edicion = defineModel<EdicionDeDeposito>({ required: true });

const enQuetzales = (centavos: number) => formatearMonto(centavosATexto(centavos));
const yaUsado = computed(() => yaUsadoCentavos(props.topeCentavos));
const ayuda = computed(() => ayudaDelDineroSinRecibo(yaUsado.value > 0 ? null : props.topeCentavos, props.alCorregir));
const todo = computed(() => montoDeDepositarTodo(props.topeCentavos, props.alCorregir));
const pideMotivo = computed(
  () =>
    props.sobreElTopeCentavos > 0 ||
    props.excesoCentavos > 0 ||
    Boolean(props.errores.motivoDeExceso) ||
    edicion.value.motivoDeExceso !== '',
);
const aviso = computed(() =>
  props.sobreElTopeCentavos > 0 && edicion.value.fecha
    ? `Son ${enQuetzales(props.sobreElTopeCentavos)} más de lo que hay hoy de ventas de contado. Si ya los había ` +
      `depositado el ${formatearFecha(edicion.value.fecha)}, escriba por qué se anota hasta ahora.`
    : null,
);
const estaEnRecibos = computed(
  () => props.hayRecibosSinMarcar && (props.sobreElTopeCentavos > 0 || Boolean(props.errores.montoSinRecibo)),
);
</script>

<template>
  <div class="space-y-2">
    <p v-if="yaUsado > 0" class="text-sm font-semibold" role="status">
      {{ enQuetzales(yaUsado) }} de este dinero ya salió del dinero guardado (pagos o retiros).
    </p>
    <CampoTexto
      v-model="edicion.montoSinRecibo"
      etiqueta="Dinero guardado sin recibo pendiente (ventas de contado y restos de depósitos)"
      modo-de-entrada="decimal"
      :ayuda="ayuda"
      :error="errores.montoSinRecibo"
    />
    <BotonBase v-if="todo" variante="secundario" pequeno @click="edicion.montoSinRecibo = todo">
      Depositar todo
    </BotonBase>
    <p v-if="estaEnRecibos" class="text-sm font-semibold" role="alert">
      Ese dinero puede estar en recibos por depositar. Revise si le falta marcar alguno.
    </p>
    <p v-if="aviso" class="text-sm font-semibold text-red-700 dark:text-red-400" role="alert">{{ aviso }}</p>
    <p v-if="excesoCentavos > 0" class="text-sm font-semibold text-red-700 dark:text-red-400" role="alert">
      Se deposita {{ enQuetzales(excesoCentavos) }} más de lo que había guardado.
    </p>
    <CampoTexto
      v-if="pideMotivo"
      v-model="edicion.motivoDeExceso"
      etiqueta="Por qué se deposita más de lo que hay"
      multilinea
      :longitud-maxima="300"
      ayuda="Sale en el reporte y queda en la auditoría."
      :error="errores.motivoDeExceso"
    />
  </div>
</template>
