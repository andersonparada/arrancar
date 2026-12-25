<script setup lang="ts" generic="T extends EdicionDelPago">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import {
  esEnEfectivo,
  formasDePagoDisponibles,
  type EdicionDelPago,
} from '../../composables/descuentos/edicion-de-anticipo';
import { NOMBRES_DE_FORMA_DE_ENTREGA } from '../../composables/descuentos/textos-de-descuentos';
import { puedePagarConLoGuardado } from '../../composables/pagos/dinero-guardado';
import { AYUDA_DE_LO_GUARDADO } from '../../composables/pagos/nombre-de-lo-guardado';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import ElegirConstancia from './ElegirConstancia.vue';

/**
 * De dónde sale el dinero del anticipo. Con transferencia o cheque Bancos lleva el movimiento; en efectivo sin banco solo
 * se anota quién lo entrega. Con Bancos activo hay transferencia o cheque; sin Bancos, el efectivo. El dinero guardado de
 * las ventas se suma si se puede usar (igual que al pagar la planilla).
 */
const props = defineProps<{
  errores: Record<string, string>;
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
  bancosActivo: boolean;
}>();
const pago = defineModel<T>({ required: true });

const conLoGuardado = puedePagarConLoGuardado(usarSesion());
const formas = computed(() =>
  formasDePagoDisponibles(props.bancosActivo, conLoGuardado).map((valor) => ({
    valor,
    texto: NOMBRES_DE_FORMA_DE_ENTREGA[valor],
  })),
);
const hoy = fechaDeHoy();
const sinOpciones = computed(
  () =>
    (pago.value.forma === 'transferencia' && props.cuentas.length === 0) ||
    (pago.value.forma === 'cheque' && props.chequeras.length === 0),
);
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">Cómo sale el dinero</legend>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoSelector v-model="pago.forma" etiqueta="Forma de pago" requerido :opciones="formas" />
      <CampoTexto
        v-model="pago.fecha"
        etiqueta="Fecha de entrega"
        tipo="date"
        :maximo="hoy"
        ayuda="Si la deja vacía es hoy."
        :error="errores.fecha"
      />
    </div>
    <CampoSelector
      v-if="pago.forma === 'transferencia'"
      v-model="pago.cuentaBancariaId"
      etiqueta="Cuenta de la empresa de donde sale"
      requerido
      :opciones="cuentas"
      texto-vacio="Elija la cuenta"
      :error="errores.cuentaBancariaId"
    />
    <CampoSelector
      v-else-if="pago.forma === 'cheque'"
      v-model="pago.chequeraId"
      etiqueta="Chequera"
      requerido
      :opciones="chequeras"
      texto-vacio="Elija la chequera"
      :error="errores.chequeraId"
    />
    <CampoTexto
      v-else
      v-model="pago.pagador"
      etiqueta="Quién entrega el efectivo"
      requerido
      :longitud-maxima="150"
      ayuda="Su nombre queda en el anticipo."
      :error="errores.pagador"
    />
    <ElegirConstancia
      v-if="esEnEfectivo(pago.forma)"
      v-model="pago.constancia"
      etiqueta="Al recibir el efectivo, la persona"
      ayuda="Sin banco no hay otro control: guarde el papel firmado o con huella."
      :error="errores.constancia"
    />
    <CampoTexto
      v-if="!esEnEfectivo(pago.forma)"
      v-model="pago.referencia"
      etiqueta="Referencia"
      :longitud-maxima="60"
      ayuda="Opcional. Sirve para encontrar el movimiento al conciliar con el banco."
      :error="errores.referencia"
    />
    <p v-if="sinOpciones" class="text-sm text-amber-800 dark:text-amber-200" role="status">
      No hay {{ pago.forma === 'cheque' ? 'chequeras con cheques disponibles' : 'cuentas en quetzales' }} para elegir.
      Pida acceso a una cuenta o a una chequera, o active «Registrar para que otra persona lo pague».
    </p>
    <p v-if="pago.forma === 'dinero_guardado'" class="text-sm text-tierra-700 dark:text-tierra-200">
      {{ AYUDA_DE_LO_GUARDADO }}
    </p>
    <p v-else-if="!bancosActivo" class="text-sm text-tierra-600 dark:text-tierra-300">
      El anticipo se entrega en efectivo.
    </p>
  </fieldset>
</template>
