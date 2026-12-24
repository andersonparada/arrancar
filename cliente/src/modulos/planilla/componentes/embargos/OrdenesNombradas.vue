<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';

type Como = 'nombra' | 'favorece' | '';

const OPCIONES: { valor: Como; texto: string }[] = [
  { valor: '', texto: 'No la nombra' },
  { valor: 'favorece', texto: 'La nombra y la favorece' },
  { valor: 'nombra', texto: 'La nombra' },
];

/** Las otras órdenes de la persona que la resolución nombra, y si las favorece. */
defineProps<{ otras: { id: string; texto: string }[] }>();
const nombradas = defineModel<Record<string, 'nombra' | 'favorece'>>({ required: true });

function marcar(id: string, como: Como | undefined): void {
  const resto = Object.fromEntries(Object.entries(nombradas.value).filter(([clave]) => clave !== id));
  nombradas.value = como ? { ...resto, [id]: como } : resto;
}
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">¿Nombra otras órdenes de la persona?</legend>
    <div v-for="orden in otras" :key="orden.id" class="flex flex-col gap-1 text-sm sm:flex-row sm:items-center">
      <span class="min-w-0 flex-1 wrap-break-word">{{ orden.texto }}</span>
      <CampoSelector
        :model-value="nombradas[orden.id] ?? ''"
        class="sm:w-60"
        :etiqueta="`Cómo nombra a ${orden.texto}`"
        ocultar-etiqueta
        :opciones="OPCIONES"
        @update:model-value="marcar(orden.id, $event)"
      />
    </div>
  </fieldset>
</template>
