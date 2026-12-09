<script setup lang="ts">
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';

/** Cuántas cabezas hay de cada categoría; tocar una la pone como filtro, y tocarla de nuevo la quita. */
defineProps<{ cuentas: { categoria: string; cantidad: number }[]; elegida: string | null; parcial: boolean }>();
const emit = defineEmits<{ elegir: [categoria: string | null] }>();
</script>

<template>
  <section v-if="cuentas.length" aria-label="Cabezas por categoría" class="mb-4">
    <ul class="flex flex-wrap gap-2">
      <li v-for="cuenta in cuentas" :key="cuenta.categoria">
        <button
          type="button"
          :aria-pressed="elegida === cuenta.categoria"
          class="inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm ring-1 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
          :class="
            elegida === cuenta.categoria
              ? 'bg-campo-700 text-white ring-campo-700 dark:bg-campo-600'
              : 'bg-white text-tierra-800 ring-tierra-200 hover:bg-tierra-50 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700'
          "
          @click="emit('elegir', elegida === cuenta.categoria ? null : cuenta.categoria)"
        >
          {{ nombreDeCategoria(cuenta.categoria) }}
          <span class="font-semibold tabular-nums">{{ cuenta.cantidad }}</span>
        </button>
      </li>
    </ul>
    <p v-if="parcial" class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Son las cabezas que se ven ahora; use «Ver más» para contar el resto.
    </p>
  </section>
</template>
