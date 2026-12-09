<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { RESUMEN_DE_ANULACION, type EdicionDeAnulacion } from '../../composables/ciclos/usar-acciones-de-ciclo';

/** Anular el ciclo: pide el motivo y dice antes lo que pasa. */
defineProps<{ errores: Record<string, string>; enviando: boolean; ciclo: string }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const edicion = defineModel<EdicionDeAnulacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el ciclo" @cerrar="emit('cerrar')">
    <form id="form-anulacion" class="space-y-4" @submit.prevent="emit('anular')">
      <p class="text-sm">¿Anular «{{ ciclo }}»? {{ RESUMEN_DE_ANULACION }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Se perdió la siembra por lluvia» o «Se registró por error»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion" :cargando="enviando">Anular ciclo</BotonBase>
    </template>
  </VentanaModal>
</template>
