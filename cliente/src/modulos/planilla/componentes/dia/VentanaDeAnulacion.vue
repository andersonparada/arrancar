<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

/** Anular el día: dice qué va a pasar y pide el motivo. */
defineProps<{ abierta: boolean; resumen: string; enviando: boolean; errores: Record<string, string> }>();
const motivo = defineModel<string>({ required: true });
defineEmits<{ anular: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular el día" @cerrar="$emit('cerrar')">
    <div class="space-y-3">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        :model-value="motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="Al menos 10 letras."
        :error="errores.motivo"
        @update:model-value="motivo = String($event ?? '')"
      />
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">No anular</BotonBase>
      <BotonBase
        variante="peligro"
        :cargando="enviando"
        :deshabilitado="motivo.trim().length < 10"
        @click="$emit('anular')"
      >
        Anular el día
      </BotonBase>
    </template>
  </VentanaModal>
</template>
