<script setup lang="ts">
import type { AyudaEnLista } from '../utilidades/ayuda-de-apertura-por-regularizar';

defineProps<{ ayuda: AyudaEnLista }>();
</script>

<template>
  <div>
    <p>{{ ayuda.entrada }}</p>
    <ul class="mt-1 list-disc space-y-1 pl-5">
      <li v-for="punto in ayuda.puntos" :key="punto.caso">
        <strong class="font-semibold">{{ punto.caso }}:</strong> {{ punto.que }}
      </li>
    </ul>
  </div>
</template>
