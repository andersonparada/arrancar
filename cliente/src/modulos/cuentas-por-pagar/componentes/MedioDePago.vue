<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  opcionesDeChequeras,
  opcionesDeCuentas,
  opcionesDeCuentasParaNotas,
  opcionesDeTarjetas,
} from '../composables/pagos/opciones-del-pago';
import type { FiltroDeNotas } from '../composables/pagos/filtro-de-notas';
import type { EdicionDePago } from '../composables/pagos/edicion-de-pago';
import type { MediosDePago, NotaParaLigar } from '../servicios/tipos-de-pagos';
import type { CuentaDeNota } from '../composables/pagos/opciones-del-pago';
import type { ChequeDeApertura } from '../servicios/tipos-de-pagos';
import { TEXTOS_DE_PAGO_CON_TARJETA } from '../textos-de-tarjeta';
import ChequeReferidoDeApertura from './ChequeReferidoDeApertura.vue';
import ChequesDeAperturaParaLigar from './ChequesDeAperturaParaLigar.vue';
import NotasParaLigar from './NotasParaLigar.vue';

/** Con qué se paga: la chequera (cheque), la cuenta (nota de débito) o la nota que ya está en Bancos. */
const props = defineProps<{
  medios: MediosDePago | null;
  notas: NotaParaLigar[];
  /** Las cuentas de todas las notas vistas, para que el filtro por cuenta no se encoja al filtrar. */
  cuentasDeNotas: readonly CuentaDeNota[];
  /** Si la lista de notas llegó al tope del servidor y puede haber más. */
  notasAlTope: boolean;
  cargandoNotas: boolean;
  errores: Record<string, string>;
  cargando: boolean;
  /** El nombre del NIT del proveedor, que irá en el cheque o la nota; `null` si hay que escribirlo en Terceros. */
  beneficiario: string | null;
  /** Los cheques de la carga inicial que ofrece la forma: posfechados sin ligar, o en circulación (informativo). */
  cheques: ChequeDeApertura[];
  cargandoCheques: boolean;
  errorDeCheques?: string;
  /** Lo que suman hoy los documentos escritos, en centavos. */
  total: number;
  /** La moneda de los documentos elegidos: solo se ofrecen cuentas con las que se puede pagarla. */
  monedaDeLaDeuda?: string | null;
}>();
const emit = defineEmits<{ reintentarCheques: [] }>();
const edicion = defineModel<EdicionDePago>({ required: true });
const filtroDeNotas = defineModel<FiltroDeNotas>('filtroDeNotas', { required: true });

const esTarjeta = computed(() => edicion.value.forma === 'tarjeta');
const opciones = computed(() => {
  if (esTarjeta.value) return opcionesDeTarjetas(props.medios);
  const deuda = props.monedaDeLaDeuda ?? null;
  return edicion.value.forma === 'cheque'
    ? opcionesDeChequeras(props.medios, deuda)
    : opcionesDeCuentas(props.medios, deuda);
});
const etiquetaDelMedio = computed(() => {
  if (esTarjeta.value) return 'Tarjeta de crédito';
  return edicion.value.forma === 'cheque' ? 'Chequera' : 'Cuenta bancaria';
});
const cuentasParaNotas = computed(() => opcionesDeCuentasParaNotas(props.medios, props.cuentasDeNotas));
const textoSinMedios = computed(() => {
  if (esTarjeta.value) return TEXTOS_DE_PAGO_CON_TARJETA.sinTarjetas;
  return edicion.value.forma === 'cheque' ? 'No hay chequeras activas.' : 'No hay cuentas bancarias activas.';
});
const rutaDeBancos = computed(() =>
  edicion.value.forma === 'cheque' ? '/bancos/chequeras' : '/bancos/cuentas-bancarias',
);
const sinCuentas = computed(() => !props.cargando && opciones.value.length === 0);
</script>

<template>
  <div v-if="edicion.forma === 'nota_ligada'">
    <NotasParaLigar
      v-model="edicion.movimientoId"
      v-model:filtro="filtroDeNotas"
      :notas="notas"
      :cuentas="cuentasParaNotas"
      :al-tope="notasAlTope"
      :cargando="cargandoNotas"
      :error="errores.movimientoId"
    />
  </div>
  <ChequesDeAperturaParaLigar
    v-else-if="edicion.forma === 'cheque_de_apertura'"
    v-model="edicion.movimientoId"
    :cheques="cheques"
    :total="total"
    :cargando="cargandoCheques"
    :error-de-carga="errorDeCheques"
    :error="errores.movimientoId"
    @reintentar="emit('reintentarCheques')"
  />
  <ChequeReferidoDeApertura
    v-else-if="edicion.forma === 'cuenta_de_apertura' && cheques.length > 0"
    v-model="edicion.chequeReferidoId"
    :cheques="cheques"
    :error="errores.chequeDeAperturaReferidoId"
  />
  <div v-else-if="edicion.forma !== 'cuenta_de_apertura'" class="space-y-2">
    <CampoSelector
      v-model="edicion.medio"
      :etiqueta="etiquetaDelMedio"
      requerido
      :opciones="opciones"
      :error="errores.medio"
    />
    <p v-if="esTarjeta" class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ TEXTOS_DE_PAGO_CON_TARJETA.ayudaDeLaTarjeta }}
    </p>
    <CampoTexto
      v-if="!esTarjeta"
      :model-value="beneficiario ?? ''"
      etiqueta="Beneficiario (nombre del NIT)"
      solo-lectura
      :error="errores.proveedorId"
      ayuda="El cheque o la nota sale siempre a nombre del NIT del proveedor, no del nombre comercial."
    />
    <p v-if="sinCuentas" class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ textoSinMedios }}
      Créelas en
      <RouterLink :to="rutaDeBancos" class="font-medium underline underline-offset-2">Bancos</RouterLink>
      para poder pagar.
    </p>
  </div>
</template>
