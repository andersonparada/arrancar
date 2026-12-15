<script setup lang="ts">
import { TriangleAlert, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/**
 * Lo que el servidor avisó al guardar el ordeño (consumo gravado con IVA, hembras en retiro). No bloquea nada, pero se
 * queda a la vista hasta que el operador lo cierre: un aviso que desaparece solo no se lee.
 */
defineProps<{ avisos: string[] }>();
const emit = defineEmits<{ cerrar: [] }>();
</script>

<template>
  <div
    v-if="avisos.length"
    class="flex gap-3 rounded-xl border border-trigo-400 bg-trigo-300/30 p-3 text-sm text-tierra-900 dark:border-trigo-500/50 dark:bg-trigo-500/10 dark:text-trigo-300"
    role="alert"
  >
    <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <ul class="min-w-0 flex-1 space-y-1">
      <li v-for="aviso in avisos" :key="aviso">{{ aviso }}</li>
    </ul>
    <BotonBase variante="fantasma" pequeno :icono="X" aria-label="Cerrar los avisos" @click="emit('cerrar')" />
  </div>
</template>
