<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacionDePerdida } from '../../composables/perdidas/usar-perdidas';

/** Anular una pérdida: dice qué pasa con el costo que se había dado de baja, y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean; resumen: string }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const edicion = defineModel<EdicionDeAnulacionDePerdida>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular la pérdida" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-perdida" class="space-y-4" @submit.prevent="emit('anular')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Se registró en el ciclo equivocado» o «La causa estaba mal elegida»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion-de-perdida" :cargando="enviando">
        Anular pérdida
      </BotonBase>
    </template>
  </VentanaModal>
</template>
