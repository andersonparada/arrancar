<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacionDeAsignacion } from '../../composables/asignaciones/usar-anulacion-de-asignacion';

/** Anular una asignación: dice qué pasa con el costo y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean; resumen: string }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeAsignacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular la asignación" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-asignacion" class="space-y-4" @submit.prevent="emit('anular')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Se cargó al ciclo equivocado» o «El monto estaba mal»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion-de-asignacion" :cargando="enviando">
        Anular asignación
      </BotonBase>
    </template>
  </VentanaModal>
</template>
