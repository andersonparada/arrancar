<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacionDeAplicacion } from '../../composables/aplicaciones/usar-anulacion-de-aplicacion';

/** Anular una aplicación: dice qué pasa con los insumos y el costo, y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean; resumen: string }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeAplicacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular la aplicación" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-aplicacion" class="space-y-4" @submit.prevent="emit('anular')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Se registró en el ciclo equivocado» o «La cantidad estaba mal escrita»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion-de-aplicacion" :cargando="enviando">
        Anular aplicación
      </BotonBase>
    </template>
  </VentanaModal>
</template>
