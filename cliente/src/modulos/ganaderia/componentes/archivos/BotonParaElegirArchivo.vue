<script setup lang="ts">
import { ref, type Component } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Un botón que abre el selector de archivos; con `camara`, el celular abre directo la cámara trasera. */
defineProps<{ aceptar: string; etiqueta: string; icono: Component; camara?: boolean; cargando?: boolean }>();
const emit = defineEmits<{ elegir: [archivo: File] }>();

const selector = ref<HTMLInputElement | null>(null);

/** Entrega el archivo y limpia el selector, para poder volver a elegir el mismo. */
function alElegir(): void {
  const elegido = selector.value?.files?.[0];
  if (elegido) emit('elegir', elegido);
  if (selector.value) selector.value.value = '';
}
</script>

<template>
  <BotonBase variante="secundario" pequeno :icono="icono" :cargando="cargando" @click="selector?.click()">
    <slot>{{ etiqueta }}</slot>
  </BotonBase>
  <input
    ref="selector"
    type="file"
    class="hidden"
    :accept="aceptar"
    :capture="camara ? 'environment' : undefined"
    :aria-label="etiqueta"
    @change="alElegir"
  />
</template>
