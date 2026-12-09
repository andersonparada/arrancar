<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/**
 * Una medida escrita (a un decimal). Si la capa de abajo tiene otro valor, un botón la devuelve a él: eso quita el
 * ajuste de esta capa y el campo vuelve a seguir a la de abajo.
 */
defineProps<{
  etiqueta: string;
  valor: number | undefined;
  /** El texto del botón («Usar el de la base (25 mm)»); `null` si no hay nada que quitar. */
  usarDeAbajo: string | null;
  soloLectura: boolean;
  ayuda?: string;
}>();
const emit = defineEmits<{ escribir: [valor: number]; quitar: [] }>();

/** Un campo vacío o a medio escribir («2.») no cambia la medida: se espera a que sea un número. */
function alEscribir(escrito: string | number | null | undefined): void {
  if (escrito === '' || escrito === null || escrito === undefined) return;
  const numero = Number(escrito);
  if (Number.isFinite(numero)) emit('escribir', numero);
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <CampoTexto
      :model-value="valor ?? ''"
      :etiqueta="etiqueta"
      tipo="number"
      paso="0.1"
      modo-de-entrada="decimal"
      :solo-lectura="soloLectura"
      :ayuda="ayuda"
      @update:model-value="alEscribir"
    />
    <button
      v-if="usarDeAbajo && !soloLectura"
      type="button"
      class="self-start min-h-9 rounded px-1 py-2 text-left text-xs font-medium text-campo-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-campo-400"
      @click="emit('quitar')"
    >
      {{ usarDeAbajo }}
    </button>
  </div>
</template>
