<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const cierre = defineModel<{ abierta: boolean; id: string; vigenteHasta: string }>({ required: true });
const emit = defineEmits<{ guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="cierre.abierta" titulo="Cerrar resolución" @cerrar="cierre.abierta = false">
    <form @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="cierre.vigenteHasta"
        etiqueta="Último día en que rige"
        tipo="date"
        ayuda="Una resolución no se borra ni se cambia: se cierra."
        :error="errores.vigenteHasta"
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="cierre.abierta = false">Cancelar</BotonBase>
      <BotonBase :cargando="enviando" @click="emit('guardar')">Cerrar resolución</BotonBase>
    </template>
  </VentanaModal>
</template>
