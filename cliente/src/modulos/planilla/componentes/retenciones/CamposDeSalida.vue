<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import { NOMBRES_DE_MEDIO_REAL } from '../../composables/retenciones/detalles-del-pago';
import type { EdicionDePagoDeRetencion } from '../../composables/retenciones/edicion-de-pago-de-retencion';
import type { usarMediosDePago } from '../../composables/pagos/usar-medios-de-pago';

/** De dónde sale el dinero, cuándo y con qué comprobante. */
const props = defineProps<{ medios: ReturnType<typeof usarMediosDePago>; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDePagoDeRetencion>({ required: true });
const { bancosActivo, puedeVerCuentas, opcionesDeCuentas } = props.medios;
const mediosReales = opcionesDeLista(NOMBRES_DE_MEDIO_REAL, false);
const hoy = fechaDeHoy();
</script>

<template>
  <div class="space-y-3">
    <template v-if="bancosActivo">
      <CampoSelector
        v-model="edicion.cuentaBancariaId"
        etiqueta="Transferencia desde la cuenta"
        requerido
        :opciones="opcionesDeCuentas"
        texto-vacio="Elija la cuenta"
        :error="errores.cuentaBancariaId"
      />
      <p v-if="!puedeVerCuentas" class="text-sm text-red-700 dark:text-red-400">
        No puede ver las cuentas bancarias: pídalo a quien administra los usuarios.
      </p>
    </template>
    <template v-else>
      <CampoSelector
        v-model="edicion.medioReal"
        etiqueta="Cómo se entregó"
        requerido
        :opciones="mediosReales"
        texto-vacio="Elija el medio"
        :error="errores.medioReal"
      />
      <CampoTexto v-model="edicion.pagador" etiqueta="Quién entregó" requerido :error="errores.pagador" />
      <CampoTexto v-model="edicion.referenciaDelMedio" etiqueta="Número de cheque o referencia" />
    </template>
    <CampoTexto
      v-model="edicion.fecha"
      etiqueta="Fecha"
      tipo="date"
      :maximo="hoy"
      ayuda="En blanco, hoy."
      :error="errores.fecha"
    />
    <CampoTexto
      v-model="edicion.comprobanteNumero"
      etiqueta="Número de comprobante"
      ayuda="Si ya se lo dieron; también puede anotarlo después."
      :error="errores.comprobanteNumero"
    />
    <CampoTexto
      v-model="edicion.comprobanteFecha"
      etiqueta="Fecha del comprobante"
      tipo="date"
      :maximo="hoy"
      :error="errores.comprobanteFecha"
    />
  </div>
</template>
