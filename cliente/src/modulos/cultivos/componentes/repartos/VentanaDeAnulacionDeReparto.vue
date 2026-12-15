<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacionDeReparto } from '../../composables/repartos/usar-anulacion-de-reparto';

/** Anular un reparto: dice qué pasa con el costo y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean; resumen: string }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeReparto>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el reparto" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-reparto" class="space-y-4" @submit.prevent="emit('anular')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Faltaba asignar un gasto a la bolsa» o «Se eligió el mes equivocado»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion-de-reparto" :cargando="enviando">
        Anular reparto
      </BotonBase>
    </template>
  </VentanaModal>
</template>
