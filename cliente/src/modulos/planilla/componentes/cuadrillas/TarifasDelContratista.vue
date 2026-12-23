<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeCuadrilla } from '../../composables/cuadrillas/edicion-de-cuadrilla';

/** Lo pactado con el contratista; sirve para revisar su factura y no genera ningún pago. */
defineProps<{ errores: Record<string, string>; pideDesde: boolean }>();
const edicion = defineModel<EdicionDeCuadrilla>({ required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto
      v-model="edicion.tarifaDiaria"
      etiqueta="Tarifa pactada por día (opcional)"
      modo-de-entrada="decimal"
      :error="errores.tarifaDiaria"
    />
    <CampoTexto
      v-model="edicion.tarifaPorUnidad"
      etiqueta="Tarifa pactada por unidad (opcional)"
      modo-de-entrada="decimal"
      :error="errores.tarifaPorUnidad"
    />
    <CampoTexto
      v-if="pideDesde"
      v-model="edicion.tarifaDesde"
      etiqueta="La tarifa nueva rige desde"
      tipo="date"
      requerido
      ayuda="Las jornadas desde ese día toman la tarifa nueva; las anteriores conservan la suya."
      :error="errores.tarifaDesde"
    />
  </div>
</template>
