<script setup lang="ts">
import { Pencil, Trash2 } from 'lucide-vue-next';

defineProps<{ nombre: string }>();
const emit = defineEmits<{ cambiar: []; quitar: [] }>();
const CLASE =
  'rounded-lg p-2 text-tierra-600 hover:bg-tierra-100 focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-tierra-300 dark:hover:bg-tierra-700';
</script>

<template>
  <div v-permiso="'presupuestos.presupuestos.editar'" class="flex shrink-0">
    <button type="button" :class="CLASE" :aria-label="`Cambiar ${nombre}`" title="Cambiar" @click="emit('cambiar')">
      <Pencil class="size-4" aria-hidden="true" />
    </button>
    <button type="button" :class="CLASE" :aria-label="`Quitar ${nombre}`" title="Quitar" @click="emit('quitar')">
      <Trash2 class="size-4" aria-hidden="true" />
    </button>
  </div>
</template>
