<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { CamposDeCifra } from '../../composables/cifras/edicion-de-cifra';

/** Desde cuándo rige y de dónde sale: lo piden todas las cifras. En los asuetos la vigencia es la propia fecha. */
const campos = defineModel<CamposDeCifra>({ required: true });
defineProps<{ errores: Record<string, string>; etiquetaDeFecha?: string; campoDeFecha?: 'vigenteDesde' | 'fecha' }>();
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="campos[campoDeFecha ?? 'vigenteDesde']"
      tipo="date"
      :etiqueta="etiquetaDeFecha ?? 'Rige desde'"
      requerido
      :error="errores[campoDeFecha ?? 'vigenteDesde']"
      ayuda="Si ya hay una cifra con esta misma fecha, la nueva la corrige."
    />
    <CampoTexto
      v-model="campos.fuente"
      etiqueta="Fuente"
      requerido
      multilinea
      :longitud-maxima="300"
      placeholder="Acuerdo Gubernativo 256-2025, art. 1"
      ayuda="Acuerdo, decreto y artículo de donde sale la cifra. Queda a la vista de todos."
      :error="errores.fuente"
    />
  </div>
</template>
