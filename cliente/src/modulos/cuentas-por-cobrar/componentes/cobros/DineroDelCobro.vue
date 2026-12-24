<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { EdicionDeCobro } from '../../composables/cobros/edicion-de-cobro';
import type { MedioDeCobro } from '../../servicios/tipos-de-cobros';

/** Cómo se recibió el dinero: monto, medio, fecha, la cuenta de un depósito y la referencia (con el banco de un cheque). */
const props = defineProps<{
  medios: { valor: MedioDeCobro; texto: string }[];
  cuentas: { valor: string | null; texto: string }[];
  /** Lo que se está aplicando a las facturas, en centavos: es el monto mientras no se escriba otro. */
  aplicadoCentavos: number;
  errores: Record<string, string>;
  avisoDeCuentas: string | null;
}>();
const edicion = defineModel<EdicionDeCobro>({ required: true });
const opcionesDeMedio = computed(() => [{ valor: null, texto: 'Elija el medio' }, ...props.medios]);
const pidePapel = computed(() => edicion.value.forma === 'directo' && edicion.value.medio !== 'efectivo');
const sugerido = computed(() => (props.aplicadoCentavos > 0 ? centavosATexto(props.aplicadoCentavos) : ''));
</script>

<template>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <CampoTexto
      v-model="edicion.monto"
      etiqueta="Monto recibido"
      modo-de-entrada="decimal"
      :placeholder="sugerido"
      :ayuda="
        sugerido
          ? `Si lo deja vacío se recibe ${formatearMonto(sugerido)}, lo que cubre a las facturas.`
          : 'Escriba cuánto dinero entregó el cliente.'
      "
      :error="errores.monto"
      :revisar="errorDeMonto"
    />
    <CampoTexto
      v-model="edicion.fecha"
      etiqueta="Fecha del cobro"
      tipo="date"
      ayuda="Si la deja vacía se usa la de hoy."
      :error="errores.fecha"
    />
    <CampoSelector
      v-model="edicion.medio"
      etiqueta="Medio"
      :opciones="opcionesDeMedio"
      requerido
      :error="errores.medio"
    />
    <div v-if="edicion.forma === 'deposito'" class="space-y-1">
      <CampoSelector
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta donde se depositó"
        :opciones="cuentas"
        requerido
        :error="errores.cuentaBancariaId"
      />
      <p v-if="avisoDeCuentas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ avisoDeCuentas }}</p>
    </div>
    <CampoTexto
      v-model="edicion.referencia"
      :etiqueta="pidePapel ? 'Número de cheque, transferencia o tarjeta' : 'Referencia (opcional)'"
      :requerido="pidePapel"
      :longitud-maxima="100"
      :error="errores.referencia"
    />
    <CampoTexto
      v-if="edicion.medio === 'cheque'"
      v-model="edicion.bancoDelCheque"
      etiqueta="Banco del cheque"
      :requerido="edicion.forma === 'directo'"
      :longitud-maxima="60"
      :error="errores.bancoDelCheque"
    />
  </div>
</template>
