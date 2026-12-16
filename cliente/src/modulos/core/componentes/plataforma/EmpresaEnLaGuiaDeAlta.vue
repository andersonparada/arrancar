<script setup lang="ts">
import { CircleAlert, CircleCheck, LogIn } from 'lucide-vue-next';
import type { EmpresaDeLaGuia } from '../../composables/plataforma/guia-de-alta';
import BotonBase from '../BotonBase.vue';

defineProps<{ empresa: EmpresaDeLaGuia }>();
const emit = defineEmits<{ entrar: [] }>();
</script>

<template>
  <li class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="min-w-0 break-words font-medium">{{ empresa.nombre }}</p>
      <BotonBase v-if="empresa.pendientes.length" variante="secundario" pequeno :icono="LogIn" @click="emit('entrar')">
        Entrar y configurar
      </BotonBase>
    </div>
    <ul v-if="empresa.pendientes.length" class="mt-2 space-y-1 text-sm">
      <li v-for="pendiente in empresa.pendientes" :key="pendiente.clave" class="flex gap-2">
        <CircleAlert class="mt-0.5 size-4 shrink-0 text-trigo-600 dark:text-trigo-300" aria-hidden="true" />
        <span class="min-w-0 break-words"
          ><span class="sr-only">Falta: </span>{{ pendiente.descripcion }}
          <code class="text-xs text-tierra-500">{{ pendiente.clave }}</code></span
        >
      </li>
    </ul>
    <p v-else class="mt-1 flex items-center gap-2 text-sm text-campo-700 dark:text-campo-300">
      <CircleCheck class="size-4 shrink-0" aria-hidden="true" />
      {{ empresa.listas ? 'Todo lo requerido tiene valor.' : 'No hay nada requerido en sus módulos.' }}
    </p>
  </li>
</template>
