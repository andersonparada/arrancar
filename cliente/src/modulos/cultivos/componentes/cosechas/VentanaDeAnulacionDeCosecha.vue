<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacionDeCosecha } from '../../composables/cosechas/usar-anulacion-de-cosecha';

/** Anular una cosecha: dice qué pasa con la bodega y el costo, y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean; resumen: string }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeCosecha>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular la cosecha" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-cosecha" class="space-y-4" @submit.prevent="emit('anular')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Se registró en el ciclo equivocado» o «El peso estaba mal escrito»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion-de-cosecha" :cargando="enviando">
        Anular cosecha
      </BotonBase>
    </template>
  </VentanaModal>
</template>
