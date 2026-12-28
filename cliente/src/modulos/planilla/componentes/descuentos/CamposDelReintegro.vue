<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  comoSePagaSinBancos,
  maximoAReintegrar,
  ofreceConLaPlanilla,
  vaEnEfectivo,
  vaEnElFiniquito,
  type EdicionDeReintegro,
} from '../../composables/descuentos/reintegro-de-descuento';
import { avisoSinMedios } from '../../composables/descuentos/textos-del-pago-de-reintegro';
import { camposDeLaClase } from '../../composables/descuentos/campos-de-la-clase';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';

/** Los datos de un reintegro; el medio de pago solo se pide cuando la empresa los paga por Bancos. */
const props = defineProps<{
  errores: Record<string, string>;
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
  /** Tiene permiso de sacar el dinero; sin él solo puede dejarlo por pagar. */
  puedePagar: boolean;
}>();
const edicion = defineModel<EdicionDeReintegro>({ required: true });
const sesion = usarSesion();
const hoy = fechaDeHoy();
const maximo = computed(() => (edicion.value.descuento ? maximoAReintegrar(edicion.value.descuento) : 0));
const esEmbargo = computed(() => camposDeLaClase(edicion.value.descuento?.clase ?? null).esEmbargo);
const POR_PAGAR = { valor: 'por_banco' as const, texto: 'Dejarlo por pagar (lo paga otra persona)' };
const comoSePaga = computed(() => {
  if (vaEnEfectivo(edicion.value)) {
    return 'Ya no trabaja aquí: se le paga en efectivo y firma un recibo. Sale de la caja de la planilla.';
  }
  if (edicion.value.seLePagaAparte) return 'Ya no trabaja aquí: se le paga por el banco.';
  return edicion.value.porBancos ? 'La empresa paga los reintegros por el banco.' : comoSePagaSinBancos(edicion.value);
});
const formas = computed(() => [
  ...(props.puedePagar ? [{ valor: 'cheque' as const, texto: 'Cheque' }] : []),
  ...(props.puedePagar ? [{ valor: 'transferencia' as const, texto: 'Transferencia' }] : []),
  POR_PAGAR,
]);
const sinMedios = computed(() => {
  const { forma } = edicion.value;
  if (forma === 'por_banco') return null;
  const opciones = forma === 'cheque' ? props.chequeras : props.cuentas;
  return opciones.length ? null : avisoSinMedios(forma, { puede: sesion.puede, queHagaOtra: 'registre' });
});
</script>

<template>
  <div class="space-y-3">
    <h3 class="text-sm font-semibold">{{ esEmbargo ? 'Devolver lo retenido' : 'Devolver lo descontado de más' }}</h3>
    <p class="rounded-xl bg-tierra-50 p-3 text-sm text-tierra-700 dark:bg-tierra-800/60 dark:text-tierra-200">
      {{ comoSePaga }}
    </p>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto a devolver"
        requerido
        modo-de-entrada="decimal"
        placeholder="0.00"
        :ayuda="
          esEmbargo
            ? `Hasta ${formatearMonto(maximo)}. Lo retenido de más se devuelve completo, en un solo pago.`
            : `Hasta ${formatearMonto(maximo)}.`
        "
        :error="errores.monto"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoy"
        :ayuda="
          esEmbargo
            ? 'Vacía: hoy. No puede ser anterior a lo que devuelve ni al día en que se autorizó.'
            : 'Vacía: hoy.'
        "
        :error="errores.fecha"
      />
    </div>
    <CampoInterruptor
      v-if="edicion.porBancos && ofreceConLaPlanilla(edicion)"
      v-model="edicion.conLaPlanilla"
      :etiqueta="
        edicion.descuento?.seDevuelveConElFiniquito
          ? 'Devolverlo con el finiquito'
          : 'Devolverlo con la próxima planilla'
      "
      :descripcion="
        edicion.descuento?.seDevuelveConElFiniquito
          ? 'La relación ya terminó: va en el finiquito o en una complementaria.'
          : 'Este pago necesita aprobación en el banco.'
      "
    />
    <template v-if="vaEnEfectivo(edicion)">
      <CampoTexto
        v-model="edicion.recibidoPor"
        etiqueta="Quién firma de recibido"
        requerido
        :longitud-maxima="150"
        :error="errores.recibidoPor"
      />
      <p v-if="!puedePagar" class="text-sm text-amber-800 dark:text-amber-200" role="status">
        Para entregar efectivo necesita el permiso de pagar reintegros: que lo registre quien lo tenga.
      </p>
    </template>
    <template v-if="edicion.porBancos && !vaEnElFiniquito(edicion)">
      <CampoSelector v-model="edicion.forma" etiqueta="Forma de pago" requerido :opciones="formas" />
      <CampoSelector
        v-if="edicion.forma === 'transferencia'"
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta de la empresa de donde sale"
        requerido
        :opciones="cuentas"
        texto-vacio="Elija la cuenta"
        :error="errores.cuentaBancariaId"
      />
      <CampoSelector
        v-else-if="edicion.forma === 'cheque'"
        v-model="edicion.chequeraId"
        etiqueta="Chequera"
        requerido
        :opciones="chequeras"
        texto-vacio="Elija la chequera"
        :error="errores.chequeraId"
      />
      <p v-if="sinMedios" class="text-sm text-amber-800 dark:text-amber-200" role="status">{{ sinMedios }}</p>
      <CampoTexto
        v-if="edicion.forma !== 'por_banco'"
        v-model="edicion.referencia"
        etiqueta="Referencia (opcional)"
        :longitud-maxima="60"
        :error="errores.referencia"
      />
    </template>
    <CampoTexto
      v-model="edicion.motivo"
      etiqueta="Motivo"
      requerido
      multilinea
      :longitud-maxima="300"
      :error="errores.motivo"
    />
  </div>
</template>
