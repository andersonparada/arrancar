<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  RESUMEN_DE_DESHACER_DIVISION,
  type EdicionDeAnulacionDeDivision,
} from '../../composables/divisiones/usar-divisiones';

/** Deshacer una división: dice qué pasa con el ciclo nuevo, el área y el costo, y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; deshacer: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeDivision>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Deshacer la división" @cerrar="emit('cerrar')">
    <form id="form-deshacer-division" class="space-y-4" @submit.prevent="emit('deshacer')">
      <p v-if="edicion.division" class="text-sm">
        ¿Deshacer la división del {{ formatearFecha(edicion.division.fecha) }} entre «{{
          edicion.division.cicloDeOrigenCodigo
        }}» y «{{ edicion.division.cicloNuevoCodigo }}»?
        {{ RESUMEN_DE_DESHACER_DIVISION }}
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Se dividió por error» o «Al final todo se destinó a grano»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No deshacer</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-deshacer-division" :cargando="enviando">
        Deshacer división
      </BotonBase>
    </template>
  </VentanaModal>
</template>
