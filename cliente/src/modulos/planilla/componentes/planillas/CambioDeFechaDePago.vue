<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** La fecha de pago de una planilla de vacaciones en borrador, que se puede corregir aquí mismo. */
const props = defineProps<{ fechaDePago: string; error?: string; enviando: boolean }>();
const emit = defineEmits<{ guardar: [fecha: string] }>();

const fecha = ref(props.fechaDePago);
watch(
  () => props.fechaDePago,
  (nueva) => (fecha.value = nueva),
);
</script>

<template>
  <form class="flex flex-wrap items-end gap-3" @submit.prevent="emit('guardar', fecha)">
    <CampoTexto
      v-model="fecha"
      etiqueta="Fecha de pago"
      tipo="date"
      requerido
      ayuda="Las vacaciones se pagan antes de salir. El devengo y el mes del IGSS siguen esta fecha."
      :error="error"
    />
    <BotonBase
      tipo="submit"
      variante="secundario"
      :cargando="enviando"
      :deshabilitado="!fecha || fecha === fechaDePago"
    >
      Cambiar fecha
    </BotonBase>
  </form>
</template>
