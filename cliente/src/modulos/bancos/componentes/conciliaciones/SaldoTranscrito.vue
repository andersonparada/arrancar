<script setup lang="ts">
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { errorDeNumeroEscrito } from '@/modulos/core/utilidades/numero-escrito';
import {
  compararSaldo,
  normalizarMonto,
  textoDeDiferencia,
} from '../../composables/conciliaciones/comparacion-de-saldo';
import {
  delEmisorALibros,
  saldoSegunElEmisor,
  textoDeDiferenciaDeTarjeta,
} from '../../composables/conciliaciones/saldo-de-tarjeta';
import type { Conciliacion } from '../../servicios/conciliaciones.api';

/** El saldo final del estado de cuenta del banco, transcrito por el usuario y comparado en vivo con el calculado. */
const props = defineProps<{ conciliacion: Conciliacion; guardando?: boolean; error?: string }>();
const emit = defineEmits<{ guardar: [saldo: string | null] }>();

const sesion = usarSesion();
/** En una tarjeta el saldo se escribe y se ve como lo dice el emisor; el servidor lo guarda con el signo de los libros. */
const esTarjeta = computed(() => !!props.conciliacion.corte);
const guardado = computed(() => saldoSegunElEmisor(props.conciliacion.saldoEstadoDeCuenta, esTarjeta.value));
const texto = ref(guardado.value ?? '');
const formatoInvalido = ref(false);
watch(guardado, (saldo) => (texto.value = saldo ?? ''));
// Al corregir, el aviso de la vez anterior ya no vale: se vuelve a revisar al salir del campo o al guardar.
watch(texto, () => (formatoInvalido.value = false), { flush: 'sync' });

const editable = computed(
  () =>
    props.conciliacion.estado === 'en_proceso' &&
    !props.conciliacion.previaAlSaldoTranscrito &&
    sesion.puede('bancos.conciliaciones.conciliar'),
);
const enLibros = (escrito: string): string | null => (esTarjeta.value ? delEmisorALibros(escrito) : escrito);
const comparacion = computed(() =>
  compararSaldo(
    editable.value ? enLibros(texto.value) : props.conciliacion.saldoEstadoDeCuenta,
    props.conciliacion.saldoQueDebeMostrarElEstadoDeCuenta,
  ),
);
const textoDeLaDiferencia = computed(() => {
  if (comparacion.value.estado !== 'difiere') return '';
  const { diferencia } = comparacion.value;
  return esTarjeta.value
    ? textoDeDiferenciaDeTarjeta(diferencia, moneda.value)
    : textoDeDiferencia(diferencia, moneda.value);
});
const errorVisible = computed(
  () =>
    props.error ??
    (formatoInvalido.value
      ? (errorDeNumeroEscrito(texto.value) ?? 'Escriba el saldo como 1250.50 (hasta 2 decimales).')
      : undefined),
);

/** Guarda si el texto es un importe válido (o vacío, que borra) y cambió respecto de lo guardado. */
function guardar(): void {
  const vacio = texto.value.trim() === '';
  const monto = vacio ? null : normalizarMonto(texto.value);
  formatoInvalido.value = !vacio && monto === null;
  if (formatoInvalido.value || monto === guardado.value) return;
  emit('guardar', monto);
}

/** La moneda de la cuenta de la pantalla: todos los montos van en ella. */
const moneda = usarMonedaDeLaCuenta();
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h3 class="text-base font-semibold">
      {{ esTarjeta ? 'Saldo por pagar del estado de cuenta del emisor' : 'Saldo del estado de cuenta del banco' }}
    </h3>
    <p v-if="conciliacion.previaAlSaldoTranscrito" class="text-sm text-tierra-600 dark:text-tierra-300">
      Esta conciliación se elaboró antes de que se pidiera transcribir el saldo del estado de cuenta, por eso no lo
      tiene. No se puede autorizar así: devuélvala para que quien la elaboró escriba el saldo.
    </p>
    <template v-else>
      <form v-if="editable" class="flex flex-wrap items-end gap-2 print:hidden" @submit.prevent="guardar">
        <div class="min-w-0 flex-1 basis-48">
          <CampoTexto
            v-model="texto"
            tipo="number"
            modo-de-entrada="text"
            :etiqueta="esTarjeta ? 'Saldo por pagar que dice el emisor (Q)' : 'Saldo final que muestra el banco (Q)'"
            sin-correccion
            :error="errorVisible"
            :ayuda="
              esTarjeta
                ? 'Viene del corte registrado: cámbielo solo si lo copió mal. Se guarda al salir del campo.'
                : 'Cópielo tal como aparece en el estado de cuenta. Se guarda al salir del campo.'
            "
            @focusout="guardar"
          />
        </div>
        <BotonBase tipo="submit" variante="secundario" :cargando="guardando">Guardar</BotonBase>
      </form>
      <p
        v-if="conciliacion.saldoEstadoDeCuenta !== null"
        :class="{ 'hidden print:block': editable }"
        class="text-2xl font-bold"
      >
        {{ formatearMonto(guardado ?? conciliacion.saldoEstadoDeCuenta, moneda) }}
      </p>
      <p v-else-if="!editable" class="text-sm text-tierra-500">No se transcribió el saldo.</p>
      <p
        v-if="comparacion.estado === 'coincide'"
        role="status"
        class="text-sm font-medium text-campo-700 dark:text-campo-400"
      >
        Coincide con el saldo calculado.
      </p>
      <p
        v-else-if="comparacion.estado === 'difiere'"
        role="status"
        class="text-sm font-medium text-red-700 dark:text-red-400"
      >
        {{ textoDeLaDiferencia }}
      </p>
    </template>
  </TarjetaBase>
</template>
