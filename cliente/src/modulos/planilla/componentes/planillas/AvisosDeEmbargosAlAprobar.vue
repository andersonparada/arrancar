<script setup lang="ts">
import { nombreConNotas } from '../../composables/faltas/septimo-con-falta';
import { TriangleAlert } from 'lucide-vue-next';
import type { AvisoAgrupado } from '../../composables/planillas/avisos-de-recibo';

/**
 * Lo que el cálculo encontró en los embargos, y el séptimo que se pierde por una falta, a la vista al aprobar. Un embargo fijado a mano sobre el tope de la ley
 * impide aprobar (`bloquea`); los demás avisos no bloquean, pero conviene leerlos.
 */
defineProps<{ avisos: AvisoAgrupado[]; bloquea: boolean }>();
</script>

<template>
  <section v-if="avisos.length" class="space-y-2" aria-label="Avisos de la planilla">
    <p
      v-if="bloquea"
      class="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-900 dark:bg-red-950/40 dark:text-red-100"
      role="alert"
    >
      No se puede aprobar: hay un embargo ajustado a mano que pasa del tope de la ley. Cierre esta ventana, corrija esa
      línea en el recibo y vuelva a aprobar.
    </p>
    <ul class="space-y-2">
      <li
        v-for="aviso in avisos"
        :key="aviso.codigo"
        class="rounded-xl p-3 text-sm ring-1"
        :class="
          aviso.gravedad === 'destacado'
            ? 'bg-red-50 text-red-950 ring-red-300 dark:bg-red-950/30 dark:text-red-100 dark:ring-red-700'
            : 'bg-amber-50 text-amber-950 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700'
        "
      >
        <p class="flex gap-2 font-medium">
          <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {{ aviso.texto }}
        </p>
        <p class="mt-1">
          <span class="font-medium"
            >{{ aviso.personas.length === 1 ? '1 persona' : `${aviso.personas.length} personas` }}:</span
          >
          {{ aviso.personas.map(nombreConNotas).join(', ') }}
        </p>
      </li>
    </ul>
  </section>
</template>
