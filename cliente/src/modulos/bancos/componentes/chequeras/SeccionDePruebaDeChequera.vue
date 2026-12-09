<script setup lang="ts">
import { CircleCheck, Printer, TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import type { FormatoDeLaChequeraDetalle } from '../../servicios/tipos-de-formatos-de-cheque';

/**
 * Si los cheques de esta chequera ya se probaron con su formato y su ajuste, y el camino para hacerlo: se imprime la hoja
 * en blanco, se pone contra un cheque a la luz y se confirma «La prueba quedó alineada» en esa pantalla. Con cambios sin
 * guardar la prueba sería de otra cosa, así que primero se guarda.
 */
defineProps<{ detalle: FormatoDeLaChequeraDetalle; hayCambios: boolean }>();
</script>

<template>
  <section class="space-y-2 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700" aria-labelledby="titulo-prueba">
    <h3 id="titulo-prueba" class="text-sm font-semibold">Prueba de alineación</h3>
    <p
      v-if="detalle.probado"
      class="flex items-start gap-2 text-sm font-medium text-campo-700 dark:text-campo-400"
      role="status"
    >
      <CircleCheck class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      Probado: los cheques de esta chequera salen donde deben.
    </p>
    <p v-else class="flex items-start gap-2 text-sm text-tierra-800 dark:text-trigo-300" role="status">
      <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {{ detalle.motivoSinProbar ?? 'Todavía no se probó.' }}
    </p>
    <ul v-if="detalle.avisos.length" class="space-y-1 text-xs text-tierra-600 dark:text-tierra-300">
      <li v-for="aviso in detalle.avisos" :key="aviso">{{ aviso }}</li>
    </ul>
    <p v-if="hayCambios" class="text-xs text-tierra-600 dark:text-tierra-300">
      Guarde el ajuste para poder imprimir la prueba con él.
    </p>
    <RouterLink
      v-else
      v-permiso="'bancos.formatos-de-cheque.ver'"
      :to="{ name: 'bancos.formatos-de-cheque.prueba', query: { chequera: detalle.chequeraId } }"
      class="inline-flex items-center gap-2 text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
    >
      <Printer class="size-4" aria-hidden="true" />
      {{ detalle.probado ? 'Imprimir la hoja de prueba otra vez' : 'Imprimir la hoja de prueba y confirmarla' }}
    </RouterLink>
  </section>
</template>
