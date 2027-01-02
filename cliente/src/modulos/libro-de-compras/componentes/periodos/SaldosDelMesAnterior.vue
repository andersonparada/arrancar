<script setup lang="ts">
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import type { DeclaracionEnEdicion } from '../../composables/periodos/datos-de-periodos';
import { VENTANA_DE_DECLARACION as textos } from '../../textos-de-periodos';

/** Los saldos a favor del mes anterior en un solo grupo: la pregunta del servidor vale para los dos. */
defineProps<{ aviso?: string | null | undefined; conCredito: boolean; errores: Record<string, string> }>();
const edicion = defineModel<DeclaracionEnEdicion>({ required: true });
</script>

<template>
  <fieldset class="flex flex-col gap-3 rounded-lg p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <legend class="px-1 text-sm font-semibold">{{ textos.saldos }}</legend>
    <p
      v-if="aviso"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
      role="status"
    >
      {{ aviso }}
    </p>
    <p v-if="conCredito" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.dosSaldos }}</p>
    <CampoNumero
      v-if="conCredito"
      v-model="edicion.creditoAnterior"
      :etiqueta="textos.credito"
      :ayuda="textos.creditoAyuda"
      :error="errores.remanenteDeCreditoAnterior"
      paso="0.01"
    />
    <CampoNumero
      v-model="edicion.remanenteAnterior"
      :etiqueta="textos.remanente"
      :ayuda="textos.remanenteAyuda"
      :error="errores.remanenteDeRetencionesAnterior"
      paso="0.01"
    />
  </fieldset>
</template>
