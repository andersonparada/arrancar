<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeSalida } from '../../composables/dinero-guardado/edicion-de-salida';
import { ayudaDelGasto, NOMBRES_DE_COMPROBANTE, TEXTOS_DE_SALIDA } from '../../textos-de-dinero-guardado';
import OpcionesEnBotones from './OpcionesEnBotones.vue';

/** Solo lo que pide el destino escogido. */
const props = defineProps<{
  errores: Record<string, string>;
  conceptos: { valor: string; texto: string }[];
  conLibroDeCompras: boolean;
  conCuentasPorPagar: boolean;
  conComprasPagadas?: boolean;
}>();
const edicion = defineModel<EdicionDeSalida>({ required: true });
const comprobantes = Object.entries(NOMBRES_DE_COMPROBANTE).map(([valor, texto]) => ({
  valor: valor as EdicionDeSalida['tipoDeComprobante'],
  texto,
}));
const nota = 'rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10';
</script>

<template>
  <div v-if="edicion.destino === 'gasto'" class="space-y-4">
    <CampoSelector
      v-model="edicion.conceptoId"
      etiqueta="En qué se gastó"
      :opciones="conceptos"
      requerido
      :error="errores.conceptoId"
      :ayuda="ayudaDelGasto(props)"
    />
    <OpcionesEnBotones
      v-model="edicion.tipoDeComprobante"
      etiqueta="Comprobante"
      :opciones="comprobantes"
      :error="errores.tipoDeComprobante"
    />
    <CampoTexto
      v-if="edicion.tipoDeComprobante !== 'ninguno'"
      v-model="edicion.numeroDeComprobante"
      etiqueta="Número del comprobante"
      requerido
      :longitud-maxima="60"
      :error="errores.numeroDeComprobante"
    />
  </div>
  <div v-else-if="edicion.destino === 'banco'" class="space-y-4">
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ TEXTOS_DE_SALIDA.banco }}</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <CampoTexto v-model="edicion.banco" etiqueta="Banco" requerido :longitud-maxima="60" :error="errores.banco" />
      <CampoTexto v-model="edicion.cuenta" etiqueta="Cuenta" requerido :longitud-maxima="40" :error="errores.cuenta" />
      <CampoTexto v-model="edicion.boleta" etiqueta="Boleta" requerido :longitud-maxima="60" :error="errores.boleta" />
    </div>
  </div>
  <p v-else-if="edicion.destino === 'dueno'" :class="nota" role="note">{{ TEXTOS_DE_SALIDA.dueno }}</p>
</template>
