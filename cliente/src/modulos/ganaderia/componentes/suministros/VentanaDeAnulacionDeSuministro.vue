<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { tituloDeSuministro } from '../../composables/suministros/detalles-de-suministro';
import type { EdicionDeAnulacionDeSuministro } from '../../composables/suministros/usar-suministros';

/** Anular un suministro pide el motivo y explica qué pasa: lo descontado vuelve a la bodega. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeSuministro>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el suministro" @cerrar="emit('cerrar')">
    <form id="form-anulacion-suministro" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="edicion.suministro" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ tituloDeSuministro(edicion.suministro) }}. Al anularlo, lo descontado vuelve a la bodega y el alimento deja
        de contar para el lote. Si lo que quiere es corregir la cantidad, anúlelo y regístrelo de nuevo.
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo de la anulación"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="Por ejemplo: se dio a otro lote."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anulacion-suministro" variante="peligro" :cargando="enviando">
        Anular suministro
      </BotonBase>
    </template>
  </VentanaModal>
</template>
