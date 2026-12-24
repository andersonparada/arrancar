<script setup lang="ts">
import { ref, watch } from 'vue';

/**
 * Un `<details>` que se abre solo cuando hay algo que ver (un error, un dato) y que NUNCA se cierra solo: lo que
 * depende de lo tecleado cambia a media palabra («12.» tiene error y «12.7» no) y cerrarlo perdería las teclas
 * siguientes. Cerrarlo es cosa de quien usa la pantalla. El `<summary>` va dentro del contenido.
 */
const props = defineProps<{ abrir?: boolean }>();
const abierto = ref(false);
watch(
  () => props.abrir,
  (abrir) => abrir && (abierto.value = true),
  { immediate: true },
);
const alAlternar = (evento: Event): void => void (abierto.value = (evento.target as HTMLDetailsElement).open);
</script>

<template>
  <details :open="abierto" @toggle="alAlternar">
    <slot />
  </details>
</template>
