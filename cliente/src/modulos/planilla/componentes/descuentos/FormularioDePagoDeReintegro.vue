<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import type { EdicionDePagoDeReintegro } from '../../composables/descuentos/pago-de-reintegro';
import { avisoSinMedios } from '../../composables/descuentos/textos-del-pago-de-reintegro';

/** De dónde sale el dinero de un reintegro que quedó «por pagar». */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
}>();
const emit = defineEmits<{ guardar: []; cancelar: [] }>();
const pago = defineModel<EdicionDePagoDeReintegro>({ required: true });
const hoy = fechaDeHoy();
const sesion = usarSesion();
const sinMedios = computed(() => {
  const { forma } = pago.value;
  const opciones = forma === 'cheque' ? props.chequeras : props.cuentas;
  return opciones.length ? null : avisoSinMedios(forma, { puede: sesion.puede, queHagaOtra: 'pague' });
});
const FORMAS = [
  { valor: 'transferencia' as const, texto: 'Transferencia' },
  { valor: 'cheque' as const, texto: 'Cheque' },
];
</script>

<template>
  <form class="space-y-3 rounded-xl bg-tierra-50 p-3 dark:bg-tierra-800/60" @submit.prevent="emit('guardar')">
    <h3 class="text-sm font-semibold">Pagar el reintegro de {{ formatearMonto(pago.monto) }}</h3>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoSelector v-model="pago.forma" etiqueta="Forma de pago" requerido :opciones="FORMAS" />
      <CampoTexto
        v-model="pago.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoy"
        ayuda="Vacía: hoy."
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
      v-else
      v-model="pago.chequeraId"
      etiqueta="Chequera"
      requerido
      :opciones="chequeras"
      texto-vacio="Elija la chequera"
      :error="errores.chequeraId"
    />
    <p v-if="sinMedios" class="text-sm text-amber-800 dark:text-amber-200" role="status">{{ sinMedios }}</p>
    <CampoTexto v-model="pago.referencia" etiqueta="Referencia (opcional)" :longitud-maxima="60" />
    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" pequeno @click="emit('cancelar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" pequeno :cargando="enviando">Revisar y pagar</BotonBase>
    </div>
  </form>
</template>
