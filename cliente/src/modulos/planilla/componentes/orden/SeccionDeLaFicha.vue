<script setup lang="ts">
import { useId } from 'vue';

/** Una parte de la ficha, con su título. */
defineProps<{ titulo: string }>();
const id = useId();
</script>

<template>
  <section class="space-y-2" :aria-labelledby="id">
    <h2 :id="id" class="font-semibold">{{ titulo }}</h2>
    <slot />
  </section>
</template>
