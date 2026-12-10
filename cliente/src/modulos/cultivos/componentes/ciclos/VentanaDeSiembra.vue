<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeSiembra } from '../../composables/ciclos/usar-acciones-de-ciclo';

/** Registrar la fecha real de siembra: el ciclo pasa a «en curso». */
defineProps<{ errores: Record<string, string>; enviando: boolean; ciclo: string }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeSiembra>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Registrar la siembra" @cerrar="emit('cerrar')">
    <form id="form-siembra" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Al registrar la siembra, «{{ ciclo }}» pasa a estar en curso. Escriba el día en que de verdad se sembró.
      </p>
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha de siembra" tipo="date" requerido :error="errores.fecha" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-siembra" :cargando="enviando">Registrar siembra</BotonBase>
    </template>
  </VentanaModal>
</template>
