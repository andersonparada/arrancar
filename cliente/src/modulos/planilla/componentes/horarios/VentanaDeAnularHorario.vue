<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

defineProps<{ abierta: boolean; resumen: string; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ cerrar: []; anular: [] }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular horario" @cerrar="emit('cerrar')">
    <form id="form-anular-horario" class="space-y-3" @submit.prevent="emit('anular')">
      <p class="text-sm">{{ resumen }}</p>
      <p class="text-sm">Los días ya anotados conservan el suyo.</p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        requerido
        :longitud-maxima="300"
        ayuda="Al menos 10 letras."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anular-horario" :cargando="enviando">Anular</BotonBase>
    </template>
  </VentanaModal>
</template>
