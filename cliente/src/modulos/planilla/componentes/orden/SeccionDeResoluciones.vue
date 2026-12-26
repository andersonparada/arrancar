<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_DESTINO, tituloDeResolucion } from '../../composables/embargos/edicion-de-resolucion';
import type { ResolucionDeLaOrden } from '../../servicios/embargos.tipos';

/** Lo que el juzgado comunicó; registrar, anular y pedir la devolución se hacen en su ventana. */
defineProps<{ resoluciones: ResolucionDeLaOrden[] }>();
const emit = defineEmits<{ administrar: [] }>();
</script>

<template>
  <div class="space-y-2">
    <p v-if="!resoluciones.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no hay resoluciones registradas.
    </p>
    <ul v-else class="space-y-2" aria-label="Resoluciones registradas">
      <li
        v-for="resolucion in resoluciones"
        :key="resolucion.id"
        class="space-y-1 rounded-xl border border-tierra-200 p-3 text-sm dark:border-tierra-700"
      >
        <p class="flex flex-wrap items-center gap-2 font-semibold">
          <span class="min-w-0 wrap-break-word" :class="{ 'line-through': resolucion.anulada }">
            {{ tituloDeResolucion(resolucion) }}
          </span>
          <InsigniaBase v-if="resolucion.anulada" tono="rojo">Anulada</InsigniaBase>
        </p>
        <p class="text-tierra-600 dark:text-tierra-300">
          Recibida el {{ formatearFecha(resolucion.recibidaEl) }} por {{ resolucion.recibidaPor }}
          <span v-if="resolucion.destinoDeLoRetenido">
            · Lo retenido: {{ NOMBRES_DE_DESTINO[resolucion.destinoDeLoRetenido] }}
          </span>
        </p>
      </li>
    </ul>
    <BotonBase variante="secundario" pequeno @click="emit('administrar')">Ver y administrar resoluciones</BotonBase>
  </div>
</template>
